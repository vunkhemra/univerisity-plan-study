<?php
declare(strict_types=1);

/**
 * Tuition payment transactions.
 *
 *   GET    /api/transactions?enrollment_id=&status=
 *   POST   /api/transactions
 *   GET    /api/transactions/{id}
 *   PUT    /api/transactions/{id}
 *   PATCH  /api/transactions/{id}/verification       manual verification only
 *   DELETE /api/transactions/{id}
 *
 * SECURITY: this module never accepts or stores bank passwords, PINs or OTPs.
 * A transaction link is only a reference the student pastes in - it NEVER
 * verifies a payment automatically. Verification is a manual action.
 */

const VERIFICATION_STATUSES = ['pending', 'verified', 'rejected'];

function transaction_select(): string
{
    return 'SELECT t.id, t.enrollment_id, t.amount::float AS amount, t.payment_date, t.bank_name, t.reference,
                   t.transaction_link, t.verification_status, t.verified_at, t.notes, t.created_at, t.updated_at,
                   e.academic_year_id, e.semester_id, e.tuition_amount::float AS tuition_amount,
                   s.semester_number, y.year_number, y.title AS year_title,
                   (SELECT COUNT(*)::int FROM attachments at WHERE at.entity_type = \'transaction\' AND at.entity_id = t.id) AS attachment_count
              FROM transactions t
              JOIN enrollments e ON e.id = t.enrollment_id
              JOIN semesters s ON s.id = e.semester_id
              JOIN academic_years y ON y.id = e.academic_year_id';
}

function validate_transaction_payload(Input $input, int $userId, ?array $existing = null): array
{
    $input->int('enrollment_id', 1, null, true)
        ->number('amount', 0.01, 999999999, true)
        ->date('payment_date', true)
        ->string('bank_name', 120, true, 2)
        ->string('reference', 120)
        ->url('transaction_link')
        ->string('notes', 1000);

    if ($existing !== null) {
        $raw = json_input();
        foreach (['enrollment_id', 'amount', 'payment_date', 'bank_name', 'reference', 'transaction_link', 'notes'] as $field) {
            if (!array_key_exists($field, $raw)) {
                $raw[$field] = $existing[$field];
            }
        }
        $input = new Input($raw);
        $input->int('enrollment_id', 1, null, true)
            ->number('amount', 0.01, 999999999, true)
            ->date('payment_date', true)
            ->string('bank_name', 120, true, 2)
            ->string('reference', 120)
            ->url('transaction_link')
            ->string('notes', 1000);
    }

    // Refuse anything that looks like a banking secret. The server must never
    // receive or store bank passwords, PINs or one-time codes.
    $forbidden = ['password', 'passcode', 'pin', 'otp', 'one_time_code', 'onetimecode', 'bank_password', 'bank_pin'];
    $rawAll = json_input();
    foreach ($rawAll as $key => $value) {
        $normalized = strtolower(preg_replace('/[^a-zA-Z]/', '', (string) $key) ?? '');
        foreach ($forbidden as $bad) {
            if (str_contains($normalized, str_replace('_', '', $bad))) {
                fail('Banking secrets (passwords, PINs, OTPs) must never be entered into University Hub.', 422, [(string) $key => 'Remove this field. Only payment references and links are allowed.']);
            }
        }
    }

    $data = validate_input_or_fail($input);
    $enrollment = fetch_one('SELECT id FROM enrollments WHERE id = :id AND user_id = :user_id', ['id' => $data['enrollment_id'], 'user_id' => $userId]);
    if ($enrollment === null) {
        $input->addError('enrollment_id', 'The selected enrollment was not found.');
    }
    return validate_input_or_fail($input);
}

$router->get('/api/transactions', function (): void {
    $userId = require_auth();
    $sql = transaction_select() . ' WHERE t.user_id = :user_id';
    $params = ['user_id' => $userId];

    if (($enrollmentId = query_int('enrollment_id')) !== null) {
        $sql .= ' AND t.enrollment_id = :enrollment_id';
        $params['enrollment_id'] = $enrollmentId;
    }
    if (($status = query_str('status')) !== null && in_array($status, VERIFICATION_STATUSES, true)) {
        $sql .= ' AND t.verification_status = :status';
        $params['status'] = $status;
    }
    $sql .= ' ORDER BY t.payment_date DESC NULLS LAST, t.id DESC';
    json_response(fetch_all($sql, $params));
});

$router->post('/api/transactions', function (): void {
    $userId = require_auth();
    $input = new Input(json_input());
    $data = validate_transaction_payload($input, $userId);

    $stmt = run_sql(
        "INSERT INTO transactions (user_id, enrollment_id, amount, payment_date, bank_name, reference, transaction_link, notes, verification_status)
         VALUES (:user_id, :enrollment_id, :amount, :payment_date, :bank_name, :reference, :transaction_link, :notes, 'pending')
         RETURNING id",
        [
            'user_id'          => $userId,
            'enrollment_id'    => $data['enrollment_id'],
            'amount'           => $data['amount'],
            'payment_date'     => $data['payment_date'],
            'bank_name'        => $data['bank_name'],
            'reference'        => $data['reference'],
            'transaction_link' => $data['transaction_link'],
            'notes'            => $data['notes'],
        ]
    );
    $id = (int) $stmt->fetchColumn();
    $row = fetch_one(transaction_select() . ' WHERE t.id = :id', ['id' => $id]);
    json_response(with_attachments($row, 'transaction'), 201);
});

$router->get('/api/transactions/{id}', function (int $id): void {
    $userId = require_auth();
    $row = fetch_one(transaction_select() . ' WHERE t.id = :id AND t.user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    if ($row === null) {
        fail('Transaction not found.', 404);
    }
    json_response(with_attachments($row, 'transaction'));
});

$router->put('/api/transactions/{id}', function (int $id): void {
    $userId = require_auth();
    $existing = owned_row('transactions', $id, $userId, 'Transaction');
    $input = new Input(json_input());
    $data = validate_transaction_payload($input, $userId, $existing);

    run_sql(
        'UPDATE transactions
            SET enrollment_id = :enrollment_id, amount = :amount, payment_date = :payment_date, bank_name = :bank_name,
                reference = :reference, transaction_link = :transaction_link, notes = :notes, updated_at = NOW()
          WHERE id = :id AND user_id = :user_id',
        [
            'enrollment_id'    => $data['enrollment_id'],
            'amount'           => $data['amount'],
            'payment_date'     => $data['payment_date'],
            'bank_name'        => $data['bank_name'],
            'reference'        => $data['reference'],
            'transaction_link' => $data['transaction_link'],
            'notes'            => $data['notes'],
            'id'               => $id,
            'user_id'          => $userId,
        ]
    );
    $row = fetch_one(transaction_select() . ' WHERE t.id = :id', ['id' => $id]);
    json_response(with_attachments($row, 'transaction'));
});

$router->patch('/api/transactions/{id}/verification', function (int $id): void {
    $userId = require_auth();
    owned_row('transactions', $id, $userId, 'Transaction');

    $input = new Input(json_input());
    $input->enum('verification_status', VERIFICATION_STATUSES, true)
        ->string('notes', 1000);
    $data = validate_input_or_fail($input);

    // Manual verification only: the student changes the status after checking
    // the receipt / bank statement themselves. No automatic bank API is used.
    $verifiedAt = $data['verification_status'] === 'verified' ? now_utc() : null;

    $raw = json_input();
    $notes = array_key_exists('notes', $raw)
        ? $data['notes']
        : fetch_one('SELECT notes FROM transactions WHERE id = :id', ['id' => $id])['notes'];

    run_sql(
        'UPDATE transactions
            SET verification_status = :status, verified_at = :verified_at, notes = :notes, updated_at = NOW()
          WHERE id = :id AND user_id = :user_id',
        [
            'status'      => $data['verification_status'],
            'verified_at' => $verifiedAt,
            'notes'       => $notes,
            'id'          => $id,
            'user_id'     => $userId,
        ]
    );
    $row = fetch_one(transaction_select() . ' WHERE t.id = :id', ['id' => $id]);
    json_response(with_attachments($row, 'transaction'));
});

$router->delete('/api/transactions/{id}', function (int $id): void {
    $userId = require_auth();
    owned_row('transactions', $id, $userId, 'Transaction');
    delete_attachments_for('transaction', $id, $userId);
    run_sql('DELETE FROM transactions WHERE id = :id AND user_id = :user_id', ['id' => $id, 'user_id' => $userId]);
    json_response(['message' => 'Transaction deleted.']);
});