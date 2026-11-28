Kitaab Live (live online classes for school students, classes 6 to 12), Noida. Wednesday 18 November 2026. Times UTC unless marked.

On Tuesday evening a parent wrote in: a recording of her daughter's class 8 maths lesson is being shared on a public chat group.
The CTO, Meera Joshi, asked for a security review of the repository, the pipeline and the cloud account.

repo/          the video-api repository: Dockerfile, deploy/video-api.yaml (Kubernetes), infra/main.tf (Terraform),
               package.json, worker/requirements.txt, .ci/pipeline.yml, .env.example, advisories.json (advisory feed)
captured/      Trivy (image), Checkov (Terraform) and Prowler (cloud account) output, run by the platform team
cloud/         policies.json, audit.json (the audit trail), alerts-cloud.json (the cloud security alerts), intel.json,
               pr-1187.txt (the pull request and the CI job log from Tuesday)
findings-register.csv   a starter register: one row per finding, with a CVSS vector
staging/       hosts.txt and scan_creds.txt for the Vulnerability scanner. Agreed scan window: tonight from 22:00.

The CI runners and the office both reach the cloud from 203.0.113.30. Kitaab only uses region ap-south-1 (Mumbai).
