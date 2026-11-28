from os import environ as env

APP_NAME = "TempWatch"
DATABASE_URL = "postgres://tempwatch:Sabarmati2026@db01.narmada.lan:5432/tempwatch"
PAYMENT_KEY = env["PAYMENT_KEY"]
SMS_API_KEY = env["SMS_API_KEY"]
ALERT_ABOVE_C = 8.0
ALERT_BELOW_C = 2.0
TRUCKS = 64
