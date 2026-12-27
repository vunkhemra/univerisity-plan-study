import { useState } from 'react';
import {
  UserCircle2,
  Save,
  Lock,
  Mail,
  GraduationCap,
  MapPin,
  Phone,
  IdCard,
  Building2,
  ShieldCheck,
  BookOpen,
  LogOut,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../services/resources.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import PageHeader from '../components/common/PageHeader.jsx';
import Card, { CardHeader } from '../components/common/Card.jsx';
import Button from '../components/common/Button.jsx';
import Badge from '../components/common/Badge.jsx';
import { Field, Input, Select, Textarea } from '../components/common/Form.jsx';
import { initials, formatDate } from '../utils/date.js';

const YEAR_LEVELS = [1, 2, 3, 4, 5, 6];

export default function Profile() {
  const { user, updateUser, setNewCsrfToken, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(() => ({
    name: user?.name || '',
    university: user?.university || '',
    major: user?.major || '',
    student_id: user?.student_id || '',
    year_level: user?.year_level ? String(user.year_level) : '',
    phone: user?.phone || '',
    location: user?.location || '',
    bio: user?.bio || '',
  }));
  const [profileErrors, setProfileErrors] = useState({});
  const [profileBusy, setProfileBusy] = useState(false);

  const [passwords, setPasswords] = useState({ current_password: '', new_password: '', confirm_password: '' });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [passwordBusy, setPasswordBusy] = useState(false);

  const submitProfile = async (event) => {
    event.preventDefault();
    const local = {};
    if (!profile.name.trim()) local.name = 'តម្រូវឱ្យបញ្ចូលឈ្មោះ។';
    if (Object.keys(local).length) {
      setProfileErrors(local);
      return;
    }
    setProfileErrors({});
    setProfileBusy(true);
    try {
      const updated = await authApi.updateProfile({
        name: profile.name.trim(),
        university: profile.university.trim() || null,
        major: profile.major.trim() || null,
        student_id: profile.student_id.trim() || null,
        year_level: profile.year_level ? Number(profile.year_level) : null,
        phone: profile.phone.trim() || null,
        location: profile.location.trim() || null,
        bio: profile.bio.trim() || null,
      });
      updateUser(updated);
      toast.success('បានកែប្រែប្រវត្តិរូប។');
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setProfileErrors(error.errors);
      toast.error(error.message || 'មិនអាចកែប្រែប្រវត្តិរូបបានទេ។');
    } finally {
      setProfileBusy(false);
    }
  };

  const submitPassword = async (event) => {
    event.preventDefault();
    const local = {};
    if (!passwords.current_password) local.current_password = 'តម្រូវឱ្យបញ្ចូលពាក្យសម្ងាត់បច្ចុប្បន្ន។';
    if (!passwords.new_password || passwords.new_password.length < 8) {
      local.new_password = 'ពាក្យសម្ងាត់ថ្មីត្រូវមានយ៉ាងតិច 8 តួអក្សរ។';
    }
    if (passwords.new_password !== passwords.confirm_password) {
      local.confirm_password = 'ពាក្យសម្ងាត់មិនត្រូវគ្នាទេ។';
    }
    if (Object.keys(local).length) {
      setPasswordErrors(local);
      return;
    }
    setPasswordErrors({});
    setPasswordBusy(true);
    try {
      const result = await authApi.changePassword(passwords.current_password, passwords.new_password);
      if (result.csrfToken) setNewCsrfToken(result.csrfToken);
      setPasswords({ current_password: '', new_password: '', confirm_password: '' });
      toast.success('បានប្តូរពាក្យសម្ងាត់។ សូមប្រើពាក្យសម្ងាត់ថ្មីនៅពេលចូលប្រព័ន្ធលើកក្រោយ។');
    } catch (error) {
      if (error.errors && Object.keys(error.errors).length) setPasswordErrors(error.errors);
      toast.error(error.message || 'មិនអាចប្តូរពាក្យសម្ងាត់បានទេ។');
    } finally {
      setPasswordBusy(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div>
      <PageHeader
        title="ប្រវត្តិរូប និងការកំណត់"
        subtitle="ព័ត៌មាននិស្សិតរបស់អ្នកដែលបង្ហាញលើផ្ទាំងគ្រប់គ្រង និងសុវត្ថិភាពគណនី។"
        icon={UserCircle2}
      />

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Summary card */}
        <Card className="h-fit p-5">
          <div className="flex flex-col items-center text-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-3xl border border-violet-400/30 bg-gradient-to-br from-violet-500/30 to-indigo-500/15 text-2xl font-semibold text-violet-100">
              {initials(user?.name || 'និស្សិត')}
            </span>
            <h2 className="mt-3 text-lg font-semibold text-white">{user?.name}</h2>
            <p className="text-sm text-slate-400">{user?.major || 'មិនទាន់កំណត់ជំនាញ'}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {user?.year_level ? <Badge color="violet">ឆ្នាំទី {user.year_level}</Badge> : null}
              {user?.student_id ? <Badge color="slate">{user.student_id}</Badge> : null}
            </div>
            {user?.bio ? <p className="mt-4 text-xs leading-relaxed text-slate-400">{user.bio}</p> : null}
          </div>

          <div className="mt-5 space-y-2 border-t border-white/8 pt-4 text-xs text-slate-400">
            <p className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-slate-500" /> {user?.email}</p>
            <p className="flex items-center gap-2"><Building2 className="h-3.5 w-3.5 text-slate-500" /> {user?.university || 'មិនទាន់កំណត់សាកលវិទ្យាល័យ'}</p>
            <p className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-slate-500" /> {user?.location || 'មិនទាន់កំណត់ទីតាំង'}</p>
            <p className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-slate-500" /> {user?.phone || 'មិនទាន់កំណត់លេខទូរស័ព្ទ'}</p>
            {user?.created_at ? (
              <p className="flex items-center gap-2"><ShieldCheck className="h-3.5 w-3.5 text-slate-500" /> គណនីបង្កើតនៅ {formatDate(user.created_at)}</p>
            ) : null}
          </div>

          <Button variant="danger" icon={LogOut} className="mt-5 w-full" onClick={handleLogout}>
            ចាកចេញ
          </Button>
        </Card>

        {/* Forms */}
        <div className="space-y-5 lg:col-span-2">
          <Card className="p-5">
            <CardHeader title="ប្រវត្តិរូបនិស្សិត" subtitle="បង្ហាញលើផ្ទាំងគ្រប់គ្រង និងដំណើរសិក្សារបស់អ្នក" icon={UserCircle2} />
            <form onSubmit={submitProfile} className="mt-4 grid gap-4 sm:grid-cols-2" noValidate>
              <Field label="ឈ្មោះពេញ" htmlFor="pf-name" error={profileErrors.name} required>
                <Input id="pf-name" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} error={profileErrors.name} />
              </Field>
              <Field label="អ៊ីមែល (សម្រាប់ចូល)" htmlFor="pf-email" hint="អ៊ីមែលត្រូវបានកំណត់ថេរសម្រាប់គណនីនិស្សិតម្នាក់។">
                <Input id="pf-email" value={user?.email || ''} disabled readOnly className="opacity-60" />
              </Field>
              <Field label="សាកលវិទ្យាល័យ" htmlFor="pf-university" error={profileErrors.university}>
                <Input id="pf-university" value={profile.university} onChange={(e) => setProfile({ ...profile, university: e.target.value })} placeholder="ឧ. Bangkok Institute of Technology" />
              </Field>
              <Field label="ជំនាញ" htmlFor="pf-major" error={profileErrors.major}>
                <Input id="pf-major" value={profile.major} onChange={(e) => setProfile({ ...profile, major: e.target.value })} placeholder="ឧ. វិទ្យាសាស្ត្រកុំព្យូទ័រ" />
              </Field>
              <Field label="អត្តលេខនិស្សិត" htmlFor="pf-student-id" error={profileErrors.student_id}>
                <Input id="pf-student-id" value={profile.student_id} onChange={(e) => setProfile({ ...profile, student_id: e.target.value })} placeholder="ឧ. CS-2023-0148" />
              </Field>
              <Field label="កម្រិតឆ្នាំ" htmlFor="pf-year" error={profileErrors.year_level}>
                <Select id="pf-year" value={profile.year_level} onChange={(e) => setProfile({ ...profile, year_level: e.target.value })}>
                  <option value="">មិនបានកំណត់</option>
                  {YEAR_LEVELS.map((level) => (
                    <option key={level} value={level}>ឆ្នាំទី {level}</option>
                  ))}
                </Select>
              </Field>
              <Field label="លេខទូរស័ព្ទ" htmlFor="pf-phone" error={profileErrors.phone}>
                <Input id="pf-phone" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
              </Field>
              <Field label="ទីតាំង" htmlFor="pf-location" error={profileErrors.location}>
                <Input id="pf-location" value={profile.location} onChange={(e) => setProfile({ ...profile, location: e.target.value })} />
              </Field>
              <Field label="អំពីខ្ញុំ (Bio)" htmlFor="pf-bio" error={profileErrors.bio} className="sm:col-span-2">
                <Textarea id="pf-bio" rows={3} value={profile.bio} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} />
              </Field>
              <div className="flex justify-end sm:col-span-2">
                <Button type="submit" icon={Save} loading={profileBusy}>រក្សាទុកប្រវត្តិរូប</Button>
              </div>
            </form>
          </Card>

          <Card className="p-5">
            <CardHeader title="ប្តូរពាក្យសម្ងាត់" subtitle="យ៉ាងតិច 8 តួអក្សរ។ អ្នកនឹងនៅតែចូលប្រព័ន្ធបន្ទាប់ពីប្តូររួច។" icon={Lock} />
            <form onSubmit={submitPassword} className="mt-4 grid gap-4 sm:grid-cols-3" noValidate>
              <Field label="ពាក្យសម្ងាត់បច្ចុប្បន្ន" htmlFor="pw-current" error={passwordErrors.current_password} required>
                <Input id="pw-current" type="password" autoComplete="current-password" value={passwords.current_password} onChange={(e) => setPasswords({ ...passwords, current_password: e.target.value })} error={passwordErrors.current_password} />
              </Field>
              <Field label="ពាក្យសម្ងាត់ថ្មី" htmlFor="pw-new" error={passwordErrors.new_password} required>
                <Input id="pw-new" type="password" autoComplete="new-password" value={passwords.new_password} onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })} error={passwordErrors.new_password} />
              </Field>
              <Field label="បញ្ជាក់ពាក្យសម្ងាត់ថ្មី" htmlFor="pw-confirm" error={passwordErrors.confirm_password} required>
                <Input id="pw-confirm" type="password" autoComplete="new-password" value={passwords.confirm_password} onChange={(e) => setPasswords({ ...passwords, confirm_password: e.target.value })} error={passwordErrors.confirm_password} />
              </Field>
              <div className="flex justify-end sm:col-span-3">
                <Button type="submit" variant="secondary" icon={Lock} loading={passwordBusy}>ប្តូរពាក្យសម្ងាត់</Button>
              </div>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}