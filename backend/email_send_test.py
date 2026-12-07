import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart  
from email.message import EmailMessage  
def main():
    warehouse_address = "street address\ncity, state\nopen hours/requirements"
    
    sender_address = "[email address here]"
    sender_password = "[email password here]"
    
    recipients = ["[recipient email(s) here]"]
    title = ("Subject: Ready for Pickup")
    body = (
        "THIS IS AN AUTOMATED MESSAGE TO NOTIFYING ALL RECIPIENTS THAT THE GIVEN ORDER IS READY FOR PICKUP\n" 
        "PO #number is ready to ship.\n"
        ##"Attached is the packing slip"
        "Please provide any information needed for this order to be comepleted.\n\n" "\330[1"
        "Pickup Location:"
        "\n warehouse name\n"
        f"{warehouse_address}\n\n"
        "Ship To:"
        "\ncustomer\n"
        "destination\n\n"
        "Shipment Breakdown:"
        "PO: orderkey\n"
        "Total Pallets: pallets\n\n"
        "Load ID: loadid"
        )


   

    email = MIMEText(body)
    email['From'] = sender_address
    email['To'] = ','.join(recipients)
    email['Subject'] = title
    email = MIMEText(body)
    send = smtplib.SMTP("smtp.gmail.com", 587)
    send.connect()
    send.starttls()
    send.login(sender_address, sender_password)
    send.sendmail(sender_address, email["To"], email.as_string)

main()