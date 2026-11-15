"""
Demo account for screen recordings (Instagram Reel, story).

Builds a realistic Year 2 · Semester 1 desk: courses from the study plan with marks,
preclinic requirements, upcoming exams, notes, a week's timetable and to-dos.
Dates are counted from the day it runs, so "Pathology midterm in 3 days" stays true.

  python3 marketing/demo/make_demo.py <demo user id>  > demo.sql   # SQL for Supabase
  python3 marketing/demo/make_demo.py --json                       # just look at the data

Running it again resets the demo to this exact state (handy before each recording).
Only the demo account's own rows in user_data are touched.
"""
import json
import sys
import uuid
from datetime import date, datetime, timedelta, timezone

today = date.today()
day = lambda n: (today + timedelta(days=n)).isoformat()
ms = lambda d: int(datetime.combine(today + timedelta(days=d), datetime.min.time(), tzinfo=timezone.utc).timestamp() * 1000) + 9 * 3600_000
ids = {}


def i(name):
    """stable ids inside one run, so notes and requirements point at the right course"""
    if name not in ids:
        ids[name] = str(uuid.uuid4())
    return ids[name]


def mark(name, score, out_of, weight):
    return {"id": str(uuid.uuid4()), "name": name, "score": score, "max": out_of, "weight": weight}


def course(code, name, credits, marks=None, **rest):
    c = {"id": i(code), "code": code, "name": name, "credits": credits, "mode": rest.pop("mode", "marks")}
    if c["mode"] == "marks":
        c["assessments"] = marks or []
    c.update(rest)
    return c


# ---- this semester (Year 2 · Semester 1).
# For the video: Pharmacology starts at 83.3% B+. Adding "Midterm 27/30, worth 30%" on camera lifts it to 86.7% A-,
# and then "What do I need on the final?" (out of 100, worth 40%) shows 95 for an A, 77.5 for a B+.
current = {
    "id": i("sem-current"),
    "name": "Year 2 · Semester 1",
    "number": 3,
    "courses": [
        course("PHRM224", "Pharmacology", 2, [mark("Quiz 1", 16, 20, 10), mark("Quiz 2", 17, 20, 10), mark("Assignment", 8.5, 10, 10)]),
        course("ORBL223", "Oral Biology I", 3, [mark("Quiz 1", 18, 20, 10), mark("Midterm", 26, 30, 30), mark("Practical", 18, 20, 20)]),
        course("PATH223", "Pathology", 2, [mark("Quiz 1", 15, 20, 10), mark("Quiz 2", 16, 20, 10)]),
        course("BIOM225", "Applied Dental Biomaterials II", 3, [mark("Quiz 1", 19, 20, 10), mark("Midterm", 27, 30, 30)]),
        course("OPER223", "Preclinical Operative Dentistry II", 2, [mark("Lab 1", 9, 10, 15), mark("Lab 2", 8.5, 10, 15)]),
        course("FPRO223", "Preclinical Fixed Prosthodontics I", 2, [mark("Lab 1", 8, 10, 15)]),
        course("RPRO223", "Preclinical Removable Prosthodontics I", 2, [mark("Quiz 1", 16, 20, 10)]),
        course("MICR223", "Applied Microbiology and Infection Control", 1, []),
        course("OCLS223", "Fundamentals of Occlusion", 1, []),
    ],
}

# ---- last semester, finished, so the CGPA isn't empty
previous = {
    "id": i("sem-previous"),
    "name": "Year 1 · Semester 2",
    "number": 2,
    "courses": [
        course("ANAT222", "Head and Neck Anatomy", 3, mode="percent", percent=88),
        course("BIOM224", "Applied Dental Biomaterials I", 3, mode="percent", percent=91),
        course("DANT222", "Dental Anatomy and Occlusion", 3, mode="percent", percent=86),
        course("GHST222", "General Histology", 1, mode="percent", percent=79),
        course("MICR222", "Microbiology and Immunology", 2, mode="percent", percent=84),
        course("OPER222", "Preclinical Operative Dentistry I", 2, mode="percent", percent=90),
        course("PHBS223", "Behavioural Sciences", 1, mode="percent", percent=93),
    ],
}


def req(name, target, done_days_ago, due=None):
    r = {"id": str(uuid.uuid4()), "name": name, "target": target, "done": [{"id": str(uuid.uuid4()), "date": day(-d)} for d in done_days_ago]}
    if due is not None:
        r["due"] = day(due)
    return r


requirements = {
    "OPER223": [
        req("Class II amalgam preparation", 5, [20, 13, 6], due=10),
        req("Class II amalgam restoration", 5, [12, 5]),
        req("Class III composite restoration", 4, [26, 19, 12, 4]),
    ],
    "FPRO223": [
        req("Full metal crown preparation", 3, [8], due=5),
        req("Provisional crown", 3, [], due=12),
    ],
    "RPRO223": [
        req("Primary impression", 2, [15, 9]),
        req("Special tray", 2, [7], due=9),
    ],
}


def note(title, body, days_ago):
    return {"id": str(uuid.uuid4()), "title": title, "body": body, "updatedAt": ms(-days_ago)}


notes = {
    "PHRM224": [
        note("Antibiotics in dentistry", "Amoxicillin first line\nClindamycin if allergic to penicillin\nMetronidazole for anaerobes\nDr. said this comes in the midterm", 1),
        note("Local anesthetics", "Lidocaine 2% with epinephrine 1:100,000\nMax dose 7 mg/kg with epi\nArticaine: better bone diffusion", 6),
    ],
    "ORBL223": [note("Amelogenesis", "Presecretory, secretory, maturation stages\nTomes' process makes the prism pattern", 3)],
    "PATH223": [note("Inflammation", "Acute vs chronic\nCardinal signs: rubor, calor, tumor, dolor, functio laesa", 2)],
}

exams = [
    {"id": str(uuid.uuid4()), "title": "Pathology midterm", "subject": "Pathology", "date": day(3)},
    {"id": str(uuid.uuid4()), "title": "Oral Biology practical", "subject": "Oral Biology I", "date": day(6)},
    {"id": str(uuid.uuid4()), "title": "Pharmacology midterm", "subject": "Pharmacology", "date": day(11)},
    {"id": str(uuid.uuid4()), "title": "Biomaterials final", "subject": "Applied Dental Biomaterials II", "date": day(45)},
]

# Monday = 0
blocks = [
    {"id": str(uuid.uuid4()), "title": "Pharmacology", "day": d, "start": "09:00", "end": "10:30", "kind": "lecture", "place": "Hall B"} for d in (0, 2)
] + [
    {"id": str(uuid.uuid4()), "title": "Operative lab", "day": 1, "start": "11:00", "end": "14:00", "kind": "lab", "place": "Sim lab"},
    {"id": str(uuid.uuid4()), "title": "Oral Biology", "day": 1, "start": "08:30", "end": "10:00", "kind": "lecture"},
    {"id": str(uuid.uuid4()), "title": "Fixed pros lab", "day": 3, "start": "10:00", "end": "13:00", "kind": "lab", "place": "Sim lab"},
    {"id": str(uuid.uuid4()), "title": "Pathology", "day": 4, "start": "09:00", "end": "10:30", "kind": "lecture"},
    {"id": str(uuid.uuid4()), "title": "Study: Pathology", "day": (today.weekday()) % 7, "start": "17:00", "end": "19:00", "kind": "study"},
]

now_ms = ms(0)
todos = [
    {"id": str(uuid.uuid4()), "text": "Revise inflammation chapter", "due": day(0), "done": False, "createdAt": now_ms},
    {"id": str(uuid.uuid4()), "text": "Buy wax for the crown lab", "due": day(1), "done": False, "createdAt": now_ms},
    {"id": str(uuid.uuid4()), "text": "Print Pharmacology slides", "due": day(0), "done": True, "createdAt": now_ms},
]

sessions = [{"id": str(uuid.uuid4()), "subject": s, "minutes": m, "date": day(-d)} for s, m, d in [("Pathology", 50, 0), ("Pharmacology", 25, 0), ("Oral Biology I", 75, 1), ("Pathology", 50, 2)]]

data = {
    "profile": {"name": "Lara", "year": 2},
    "setupVersion": 3,
    "theme": "light",
    "chatRulesAccepted": 1,
    "semesters": [current, previous],  # this semester first, so it's what the video opens on
    "subjects": [c["name"] for c in current["courses"]],
    "exams": exams,
    "blocks": blocks,
    "todos": todos,
    "sessions": sessions,
}
for code, reqs in requirements.items():
    data[f"requirements:{i(code)}"] = reqs
for code, ns in notes.items():
    data[f"notes:{i(code)}"] = ns

if len(sys.argv) > 1 and sys.argv[1] == "--json":
    print(json.dumps(data, indent=2, ensure_ascii=False))
    sys.exit()
if len(sys.argv) != 2:
    sys.exit("usage: make_demo.py <demo user id> | --json")
user = str(uuid.UUID(sys.argv[1]))  # refuses anything that isn't a user id

payload = json.dumps(data, ensure_ascii=False).replace("'", "''")
print(f"""-- write the demo data into the demo account (only this user's rows; newer than anything on the phone, so it wins)
insert into public.user_data (user_id, key, value, updated_at)
select '{user}', key, value, now() from jsonb_each('{payload}'::jsonb)
on conflict (user_id, key) do update set value = excluded.value, updated_at = excluded.updated_at;
select count(*) as keys_written from public.user_data where user_id = '{user}';""")
