## 1. Map the repository

A new company and a new repository: Kitaab Live's video-api. List every file, and find which one builds, which runs, which creates the cloud, and which decides what the pipeline does with other people's code.

?> How many files are in repo/ (including hidden ones)? :: 8

?> Which event starts the pipeline's preview job? :: pull_request_target

?> Whose code does the preview job check out? (pull_request.head or main) :: pull_request.head

<details><summary>Model note</summary>

Eight files, two of them hidden: .ci/pipeline.yml (in a hidden folder) and .env.example (a hidden file). The Dockerfile builds the image, deploy/video-api.yaml runs it, infra/main.tf creates the bucket, the security group and the database. The worrying line is in the pipeline: the preview job runs on pull_request_target, checks out the pull request's own code and runs npm ci and npm test with the cloud key in its variables. Anyone who opens a pull request can run code with Kitaab's secrets.

</details>
