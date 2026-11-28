from kit import after, build, chapter, clear, close, cmd, edit, files_window, save_note, say, term, wait, write

FINDINGS = """FINDINGS  Monsoon Mart cart-api   12 Nov 2026
1. Cloud key STRATUS_KEY_ID SCKA4TQ7... and its secret are in git history (deploy.sh, removed lines).
   It belongs to ci-deployer. Deleting it never un-leaked it. REVOKE it, issue a new one, keep it in CI variables.
2. GIT_TOKEN in .ci/pipeline.yml and PAYMENTS_SECRET in the Dockerfile are live secrets in today's files: revoke, move to CI variables.
3. $CI_STRATUS_KEY_ID and $CI_STRATUS_SECRET are pointers to secrets kept elsewhere, not leaks. The scanner rightly skipped them.
4. Packages: jsonwebtoken 8.5.1 to 9.0.0 and lodash 4.17.15 to 4.17.21 (HIGH). Upgrade.
5. Configuration: fix the critical first (payment key in an ENV line), then the high ones (no non-root USER, default security context).
""".splitlines(keepends=True)

scenes = [
 chapter("Opening"),
 files_window(),
 say("Hello, and welcome. Developers sometimes put passwords and cloud keys into code by mistake, then delete them and think the problem is gone. It isn't. Git remembers everything. Today you'll scan a repository for secrets, vulnerable packages and unsafe settings, including a key that was deleted but still sits in the history."),
 {"point": [0.45, 0.3], "in": "files", "secs": 1.0},
 say("The setting. Monsoon Mart, an online grocery company in Bengaluru. Thursday the twelfth of November 2026. Times are UTC unless marked. The case folder has the code repository, the Git history as a patch file, and the company's cloud audit log."),
 close("files"),
 term,

 chapter("1. Scan for secrets"),
 say("The scanner looks in three places. Secrets: keys and passwords in the files and in the Git history. Dependencies: package versions with known security advisories. And configuration: the Dockerfile, Kubernetes and Terraform files that decide how the app runs. gitleaks is a free, open-source secret scanner. We point it at the repository folder."),
 cmd("gitleaks dir repo --no-banner -v 2>&1 | grep -E 'Finding|Secret|RuleID|File|Line' | cut -c1-120", 6, cps=30),
 after("Four findings. Each one shows the rule that matched, the file and the line. A token in the pipeline file. A payment key in the Dockerfile. And two lines in the history patch: a cloud key ID and its secret. A scanner gives you candidates, and you decide which are real. Look closely at the cloud key. The patch removed it from deploy.sh, but the removed lines, the ones starting with a minus sign, still hold it."),
 cmd("grep -n -E '^[-+]export' repo/git-history.patch", 2.5),
 after("Anyone who clones the repository can read it. And see the two new lines, with the plus sign. They read dollar CI underscore STRATUS. Those are pointers to secrets stored in the build system, not secrets, and the scanner rightly left them alone. Now we look up the key ID in the cloud audit log."),
 cmd("jq -r '[.[] | select(.key_id==\"SCKA4TQ7WZ0M2RB8\")] | .[0] | [.identity, .key_id, .action] | @tsv' cloud/audit.json", 3, cps=30),
 after("It belongs to ci-deployer, the account the build pipeline uses. Deleting a secret never un-leaks it. You must revoke it and issue a new one."),
 clear,

 chapter("2. Dependencies and configuration"),
 say("Now the dependencies. The platform team saved Trivy's output for the built image."),
 cmd("grep -E 'HIGH|CRITICAL|Total' captured/trivy-cart-api.txt | cut -c1-120", 3),
 after("Forty-one known problems in the image: one critical and four high. Most are in the Debian base image, and those were trimmed from this copy. The table lists the app's own packages. jsonwebtoken and lodash are rated high, and each row gives the fixed version to upgrade to. Now configuration. Trivy can also check the Dockerfile and the Kubernetes files against a library of best practices."),
 cmd("trivy config --quiet repo 2>/dev/null | grep -E '\\((dockerfile|kubernetes)\\)$|^Failures|\\((HIGH|CRITICAL)\\):' | cut -c1-140", 3, cps=32),
 after("This takes a few seconds. Trivy reads every setting in those files, and each one that breaks a rule gets an ID and a severity: low, medium, high or critical."),
 after("Sort by severity and fix the critical ones first. The Dockerfile keeps a payment key in an ENV line, rated critical, and no line sets a non-root user. The Kubernetes file has three highs, all about running with the default security context, which allows root."),
 clear,

 chapter("3. Write it up"),
 say("Now write it up, and keep the real secrets apart from the pointers. A CI variable or a Terraform variable is only a reference to a secret stored somewhere safe, not the secret itself. Marking them correctly matters, because a scanner full of noise gets ignored."),
 edit("findings-notes.txt"),
 write(FINDINGS[0], cps=50),
 after("First, the cloud key in the history. Revoke it, don't just delete it."),
 write("".join(FINDINGS[1:3]), cps=60),
 after("Then the two secrets sitting in today's files."),
 write(FINDINGS[3], cps=60),
 after("The pointers, marked as not leaks."),
 write(FINDINGS[4], cps=60),
 after("The two packages to upgrade, and the settings, critical first."),
 write("".join(FINDINGS[5:7]), cps=60),
 save_note(),
 close("note"),
 clear,

 chapter("Where next"),
 say("That was one step from Seminar 8, Cloud and DevSecOps: posture, pipelines, secrets and automation. The full seminar has a longer video, every step at three levels, a graded hand-in that I mark myself, and a certificate at the end. The links are on your screen."),
 chapter("Wrap-up"),
 say("To recap. Scan the history, not just today's files. A leaked secret must be revoked, not just deleted. Separate real secrets from pointers, so the team trusts the scanner. Upgrade vulnerable packages to the fixed version, and fix critical settings first. Thank you for watching."),
 wait(2),
]

build("t-find-a-secret-in-git", scenes, host="monsoon-sec")
