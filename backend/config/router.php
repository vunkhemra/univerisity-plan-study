<?php
declare(strict_types=1);

/**
 * Minimal HTTP router.
 * Patterns look like "/api/assignments/{id}" - every placeholder matches a
 * numeric id and is passed to the handler as an int argument.
 */
final class Router
{
    /** @var array<int, array{0: string, 1: string, 2: callable}> */
    private array $routes = [];

    public function get(string $pattern, callable $handler): void
    {
        $this->add('GET', $pattern, $handler);
    }

    public function post(string $pattern, callable $handler): void
    {
        $this->add('POST', $pattern, $handler);
    }

    public function put(string $pattern, callable $handler): void
    {
        $this->add('PUT', $pattern, $handler);
    }

    public function patch(string $pattern, callable $handler): void
    {
        $this->add('PATCH', $pattern, $handler);
    }

    public function delete(string $pattern, callable $handler): void
    {
        $this->add('DELETE', $pattern, $handler);
    }

    public function add(string $method, string $pattern, callable $handler): void
    {
        $regex = '#^' . preg_replace('/\{[a-zA-Z_]+\}/', '(\d+)', rtrim($pattern, '/')) . '$#';
        $this->routes[] = [$method, $regex, $handler];
    }

    public function dispatch(string $method, string $path): void
    {
        $path = rtrim($path, '/');
        if ($path === '') {
            $path = '/';
        }

        $allowed = [];
        foreach ($this->routes as [$routeMethod, $regex, $handler]) {
            if (preg_match($regex, $path, $matches)) {
                if ($routeMethod === $method) {
                    array_shift($matches);
                    $handler(...array_map('intval', $matches));
                    return;
                }
                $allowed[] = $routeMethod;
            }
        }

        if ($allowed !== []) {
            header('Allow: ' . implode(', ', array_unique($allowed)));
            fail('Method not allowed for this endpoint.', 405);
        }
        fail('Endpoint not found.', 404);
    }
}