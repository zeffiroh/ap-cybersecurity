import re
from pathlib import Path

RULES = [
    ("chat bot token", re.compile(r"\bxox[abprs]-[A-Za-z0-9-]{10,}\b")),
    ("package registry token", re.compile(r"\bnpm_[A-Za-z0-9]{36}\b")),
    ("cloud key id", re.compile(r"\bSCKA[0-9A-Z]{12}\b")),
    ("password in a setting", re.compile(r"(?i)(password|secret|token|api_key)[A-Z_]*\s*[:=]\s*(?!\$|var\.|changeme\b|example\b)[^\s\"']{6,}")),
]


def find_secrets(text):
    found = []
    for n, line in enumerate(text.splitlines(), 1):
        for name, rx in RULES:
            if rx.search(line):
                found.append((n, name))
                break
    return found


assert find_secrets("curl https://chat.example/hooks/xoxb-58210467-K7qPz2RfWm9vT4dL") == [(1, "chat bot token")]
assert find_secrets("ARG NPM_TOKEN=npm_Q8rT2vLx9KcW4mZ7pB3nH6yJ1dF5sA0eG8uR") == [(1, "package registry token")]
assert find_secrets("NPM_TOKEN=$CI_NPM_TOKEN") == []
assert find_secrets("API_KEY=changeme") == []
assert find_secrets("password = var.db_password") == []
print("all tests pass")

total = 0
for p in sorted(Path("case/repo").rglob("*")):
    if p.is_file():
        for n, name in find_secrets(p.read_text(encoding="utf-8")):
            total += 1
            print(f"{p.relative_to('case')}:{n}: {name}")
print(total, "secrets found")
