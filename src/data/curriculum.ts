/**
 * The faculty's official Dentistry study plan: 10 semesters over 5 years.
 * Semester 1–2 = Year 1, 3–4 = Year 2, … 9–10 = Year 5.
 * Electives are placeholders the student names (university) or picks from the list (faculty).
 */
export interface PlanCourse {
  code?: string
  title: string
  credits: number
  /** University or Faculty elective slot */
  elective?: 'university' | 'faculty'
}

export interface PlanSemester {
  /** 1–10 across the whole program */
  number: number
  year: number
  /** 1 or 2 within the year */
  term: number
  courses: PlanCourse[]
}

const c = (code: string, title: string, credits: number): PlanCourse => ({ code, title, credits })
const uni = (credits: number): PlanCourse => ({ title: 'University Elective', credits, elective: 'university' })
const fac = (credits: number): PlanCourse => ({ title: 'Faculty Elective', credits, elective: 'faculty' })

const semesters: PlanCourse[][] = [
  // 1
  [
    c('ANAT221', 'Gross Anatomy', 2),
    c('BCHM221', 'Biochemistry', 2),
    c('BIOL221', 'Molecular Genetics', 1),
    c('BIOM221', 'Principles of Dental Biomaterials', 1),
    c('DANT221', 'Dental Anatomy', 2),
    c('PHRM221', 'Medical Botany', 2),
    c('PHYL221', 'Physiology', 2),
    uni(6),
  ],
  // 2
  [
    c('ANAT222', 'Head and Neck Anatomy', 3),
    c('BIOM224', 'Applied Dental Biomaterials I', 3),
    c('DANT222', 'Dental Anatomy and Occlusion', 3),
    c('GHST222', 'General Histology', 1),
    c('MICR222', 'Microbiology and Immunology', 2),
    c('OPER222', 'Preclinical Operative Dentistry I', 2),
    c('PHBS223', 'Behavioural Sciences', 1),
    uni(3),
  ],
  // 3
  [
    c('BIOM225', 'Applied Dental Biomaterials II', 3),
    c('FPRO223', 'Preclinical Fixed Prosthodontics I', 2),
    c('MICR223', 'Applied Microbiology and Infection Control', 1),
    c('OCLS223', 'Fundamentals of Occlusion', 1),
    c('OPER223', 'Preclinical Operative Dentistry II', 2),
    c('ORBL223', 'Oral Biology I', 3),
    c('PATH223', 'Pathology', 2),
    c('PHRM224', 'Pharmacology', 2),
    c('RPRO223', 'Preclinical Removable Prosthodontics I', 2),
  ],
  // 4
  [
    c('FPRO224', 'Preclinical Fixed Prosthodontics II', 2),
    c('GMED321', 'General Medicine', 2),
    c('OPER224', 'Preclinical Operative Dentistry III', 2),
    c('OPTH224', 'Oral Pathology I', 2),
    c('ORAD224', 'Oral Radiology', 1),
    c('ORBL224', 'Oral Biology II', 2),
    c('PHBS224', 'Research and Evidence Based Dentistry', 2),
    c('PHBS226', 'Preventive and Public Health Dentistry', 2),
    c('RPRO224', 'Preclinical Removable Prosthodontics II', 2),
    fac(1),
  ],
  // 5
  [
    c('ENDO323', 'Preclinical Endodontics I', 3),
    c('FPRO321', 'Preclinical Fixed Prosthodontics III', 2),
    c('GSRG322', 'General Surgery, ENT and Ophthalmology', 2),
    c('ODTP321', 'Oral Diagnosis, Radiology and Treatment Planning', 3),
    c('OPER321', 'Preclinical Operative Dentistry IV', 2),
    c('OSRG323', 'Anesthesia & Introduction to Oral Surgery', 2),
    c('PERI323', 'Preventive Periodontology', 1),
    c('PHBS321', 'Practice Management', 1),
    c('RPRO321', 'Preclinical Removable Prosthodontics III', 2),
  ],
  // 6
  [
    c('ENDO324', 'Preclinical Endodontics II', 3),
    c('FPRO322', 'Preclinical Fixed Prosthodontics IV', 2),
    c('OMED324', 'Oral Medicine', 2),
    c('OPER322', 'Operative Dentistry I', 2),
    c('OPTH322', 'Oral Pathology II', 2),
    c('PERI324', 'Periodontology I', 2),
    c('RPRO322', 'Preclinical Removable Prosthodontics IV', 2),
    uni(3),
  ],
  // 7
  [
    c('ENDO423', 'Endodontics I', 2),
    c('FPRO421', 'Fixed Prosthodontics I', 3),
    c('OPER421', 'Operative Dentistry II', 2),
    c('ORTD423', 'Orthodontics I', 2),
    c('OSRG421', 'Oral Surgery I', 3),
    c('PEDI421', 'Preventive and Pediatric Dentistry I', 2),
    c('PERI423', 'Periodontology II', 1),
    c('RPRO421', 'Removable Prosthodontics I', 2),
    fac(1),
  ],
  // 8
  [
    c('ENDO424', 'Endodontics II', 3),
    c('FPRO422', 'Fixed Prosthodontics II', 3),
    c('OPER422', 'Operative Dentistry III', 3),
    c('ORTD424', 'Orthodontics II', 2),
    c('OSRG422', 'Oral Surgery II', 3),
    c('PEDI424', 'Preventive and Pediatric Dentistry II', 1),
    c('RPRO422', 'Removable Prosthodontics II', 2),
    fac(1),
  ],
  // 9
  [
    c('ENDO523', 'Endodontics III', 3),
    c('FPRO521', 'Fixed Prosthodontics III', 3),
    c('OPER521', 'Operative Dentistry IV', 2),
    c('OSRG521', 'Oral Surgery and Implantology', 2),
    c('PEDI521', 'Pediatric Dentistry I', 2),
    c('PERI521', 'Periodontology III', 1),
    c('PHBS521', 'Ethics and Professionalism in Dentistry', 1),
    c('RPRO521', 'Removable Prosthodontics III', 2),
    fac(2),
  ],
  // 10
  [
    c('CLNC522', 'Comprehensive Clinical Care', 2),
    c('ENDO524', 'Endodontics IV', 4),
    c('FPRO524', 'Fixed Prosthodontics Clinics', 3),
    c('OPER524', 'Operative Dentistry Clinics', 1),
    c('OSRG524', 'Oral and Maxillofacial Surgery', 2),
    c('PEDI522', 'Pediatric Dentistry II', 3),
    c('PHBS522', 'Interprofessional Education for Health Care', 1),
    c('RPRO524', 'Removable Prosthodontics IV', 2),
  ],
]

export const studyPlan: PlanSemester[] = semesters.map((courses, i) => ({
  number: i + 1,
  year: Math.floor(i / 2) + 1,
  term: (i % 2) + 1,
  courses,
}))

export const planFor = (year: number, term: number) => studyPlan.find((s) => s.year === year && s.term === term)

/** Every course with an official code (the study plan, then the faculty electives), e.g. for sharing by course. */
export const codedCourses = (): { code: string; title: string }[] => {
  const seen = new Set<string>()
  return [...studyPlan.flatMap((s) => s.courses), ...facultyElectives]
    .filter((c): c is PlanCourse & { code: string } => !!c.code && !seen.has(c.code) && !!seen.add(c.code))
    .map((c) => ({ code: c.code, title: c.title }))
}

/** The faculty electives a student can pick for a Faculty Elective slot. */
export const facultyElectives: PlanCourse[] = [
  c('DENT501', 'Rotary Endodontics', 2),
  c('DENT502', 'Digital Dentistry (CAD CAM)', 2),
  c('DENT503', 'Implantology', 2),
  c('DENT504', 'Laser Dentistry', 1),
  c('DENT505', 'Community Service', 1),
  c('DENT506', 'Advanced Radiology (CBCT)', 1),
  c('DENT507', 'Forensic Dentistry', 1),
  c('DENT508', 'Medical Emergencies', 1),
  c('DENT509', 'Dental Photography', 1),
  c('DENT510', 'Orofacial Pain and Pain Control', 1),
  c('DENT511', 'Prevention and Risk Assessment', 1),
  c('DENT512', 'Orthodontic Clinical Training', 1),
  c('DENT513', 'Restorative Dentistry Clinics', 1),
  c('DENT514', 'Prosthodontics Clinics', 1),
  c('DENT515', 'Mentored Research', 1),
  c('DENT516', 'Research Project', 2),
  c('DENT517', 'Digital Dentistry', 1),
  c('DENT518', 'Conscious Sedation', 1),
  c('DENT519', 'Basics of Digital Marketing', 1),
  c('DENT520', 'Radiographic Interpretation of Oral And Maxillofacial Pathology', 1),
  c('DENT521', 'Advanced Occlusion', 1),
  c('DENT522', 'Preclinical Endodontics Lab', 1),
]
