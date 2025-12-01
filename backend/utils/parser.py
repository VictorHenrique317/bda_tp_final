import re
from datetime import datetime

def parse_whatsapp_chat(content):
    """
    Parses WhatsApp export lines like:
    [DD/MM/YYYY, HH:MM:SS] Sender: Message
    and supports multiline messages (continuation lines appended to previous message).
    """
    messages = []
    pattern = re.compile(r'^\[(\d{2}/\d{2}/\d{4}), (\d{2}:\d{2}:\d{2})\] ([^:]+): (.*)$')

    current = None
    for line in content.splitlines():
        m = pattern.match(line)
        if m:
            if current:
                messages.append(current)
            date_str, time_str, sender, msg = m.groups()
            try:
                ts = datetime.strptime(f"{date_str} {time_str}", "%d/%m/%Y %H:%M:%S")
            except ValueError:
                # skip malformed lines
                continue
            current = {
                "timestamp": ts.isoformat(),
                "sender": sender.strip(),
                "message": msg.strip()
            }
        else:
            # continuation of previous message
            if current:
                current["message"] += "\n" + line

    if current:
        messages.append(current)
    return messages
