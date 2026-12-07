# Kevin: added certifi to resolve SSL certificate verification
import certifi
import smtplib
import ssl
import os
from email.mime.text import MIMEText
from dotenv import load_dotenv

# Kevin: added dotenv to load email credentials from .env
load_dotenv()


def main():

    # Kevin: moved email credentials to .env for security
    sender_address = os.getenv("SMTP_EMAIL")
    sender_password = os.getenv("SMTP_PASSWORD")
    recipient = os.getenv("SMTP_TEST_RECIPIENT")

    # Kevin: added a check for missing email credentials
    if not all([sender_address, sender_password, recipient]):
        print("Missing email configuration in .env")
        return

    # Kevin: using dummy shipment data for testing purposes
    title = "TEST - Ready for Pickup"

    body = (
        "THIS IS A TEST MESSAGE\n\n"
        "PO #12345 is ready to ship.\n\n"
        "Pickup Location:\n"
        "APOPKA\n"
        "Test warehouse address\n\n"
        "Ship To:\n"
        "Test Customer\n"
        "Test Destination\n\n"
        "Shipment Breakdown:\n"
        "PO: 12345\n"
        "Total Pallets: 5\n"
        "Load ID: TEST123\n"
    )

    # Kevin: removed duplicate MIMEText call that was overwriting the email headers
    email = MIMEText(body)
    email["From"] = sender_address
    email["To"] = recipient
    email["Subject"] = title

    # Kevin: updated smtp connection and added error handling
    try:
        # Kevin: removed unnecessary send.connect() call and added a timeout to prevent connection hanging
        with smtplib.SMTP("smtp.gmail.com", 587, timeout=15) as send:
            # Kevin: added SSL context for secure TLS connection
            # using certifi's trusted certificates for SSL verification
            send.starttls(
                context=ssl.create_default_context(cafile=certifi.where())
            )
            send.login(sender_address, sender_password)

            # Kevin: fixed as_string() by adding missing parentheses
            send.sendmail(
                sender_address,
                [recipient],
                email.as_string()
            )

        print("Email sent successfully!")

    # Kevin: added SMTP and network error handling to help identify why an email fails to send
    except (smtplib.SMTPException, OSError) as e:
        print("Email failed to send:", e)


# Kevin: prevents the test from running if imported elsewhere
if __name__ == "__main__":
    main()
