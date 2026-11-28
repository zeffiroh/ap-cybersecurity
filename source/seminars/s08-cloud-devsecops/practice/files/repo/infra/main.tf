resource "stratus_bucket" "recordings" {
  name       = "kitaab-recordings"
  acl        = "public-read"
  versioning = false
}

resource "stratus_security_group" "db" {
  name = "db"
  ingress {
    from_port   = 5432
    to_port     = 5432
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "stratus_db_instance" "classes" {
  name                = "classes-db"
  publicly_accessible = true
  storage_encrypted   = true
  password            = var.db_password
}
