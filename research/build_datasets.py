# -*- coding: utf-8 -*-
"""Build verified K/F scheme semester datasets and the MSBTE programme inventory.

Source: official MSBTE curriculum search (services.msbte.edu.in/scheme_digi).
Research snapshot date: 2026-12-16.
"""
import sys, os, re, json, glob, unicodedata
from collections import Counter, OrderedDict
from bs4 import BeautifulSoup

sys.path.insert(0, 'research')
from parse_k import parse

RETRIEVED = '2026-12-16'
ACADEMIC_YEAR = '2026-27'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'research', 'raw')
PUBLIC_DATA = os.path.join(ROOT, 'public', 'data')
SCHEME_API = 'https://services.msbte.edu.in/scheme_digi/fetch_scheme_api'
CURRICULUM_PORTAL = 'https://econtent.msbte.edu.in/curriculum_search/'

ORDINALS = {'FIRST': 1, 'SECOND': 2, 'THIRD': 3, 'FOURTH': 4, 'FIFTH': 5, 'SIXTH': 6,
            'SEVENTH': 7, 'EIGHTH': 8, 'EIGHT': 8}  # F-Scheme tables use the official spelling "EIGHT"

SCHEME_META = {
    'k-scheme': {
        'id': 'k-scheme', 'name': 'K-Scheme', 'shortName': 'K',
        'fullName': 'K Scheme (Regular Diploma)', 'sourceScheme': 'K',
        'applicableAdmissionYears': ['2023-24 onwards (progressive implementation)'],
        'admissionYearNote': 'MSBTE K-Scheme implementation note: K Scheme is being implemented progressively from AY 2023-24.',
        'status': 'verified', 'sourceUrl': CURRICULUM_PORTAL,
    },
    'f-scheme': {
        'id': 'f-scheme', 'name': 'F-Scheme', 'shortName': 'F',
        'fullName': 'F Scheme (Diploma for Working Professionals)', 'sourceScheme': 'F',
        'applicableAdmissionYears': [],
        'admissionYearNote': 'Admission-year applicability is not stated on the official curriculum portal; needs verification.',
        'status': 'verified', 'sourceUrl': CURRICULUM_PORTAL,
    },
    'i-scheme': {
        'id': 'i-scheme', 'name': 'I-Scheme', 'shortName': 'I',
        'fullName': 'I Scheme (AICTE Approved Programmes)', 'sourceScheme': 'I',
        'applicableAdmissionYears': ['2017-18 onwards (progressive; varies by semester and revision)'],
        'admissionYearNote': 'Samples of official I-Scheme scheme PDFs state "With Effect From Academic Year 2017-18"; later revisions exist.',
        'status': 'needs-verification', 'sourceUrl': CURRICULUM_PORTAL,
    },
    'j-scheme': {
        'id': 'j-scheme', 'name': 'J-Scheme', 'shortName': 'J',
        'fullName': 'J Scheme (Pharmacy)', 'sourceScheme': 'J',
        'applicableAdmissionYears': [],
        'admissionYearNote': 'Needs verification from the official J-Scheme Pharmacy curriculum document.',
        'status': 'needs-verification', 'sourceUrl': CURRICULUM_PORTAL,
    },
}


def slugify(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode('ascii')
    s = s.lower().replace('&', ' and ')
    s = re.sub(r'[^a-z0-9]+', '-', s).strip('-')
    return re.sub(r'-+', '-', s)


SMALL_WORDS = {'and', 'or', 'of', 'in', 'to', 'for', 'the', 'with', 'on'}


def _title_word(w):
    inner = w.strip('()')
    if '.' in inner and inner.replace('.', '').isalpha() and inner.replace('.', '').isupper():
        return w  # preserve abbreviations such as (P.T.)
    if w.startswith('(') and w.endswith(')') and inner.isalpha() and inner.isupper() and len(inner) <= 5:
        return w  # preserve parenthesized acronyms such as (AI)
    return '-'.join(part[:1].upper() + part[1:].lower() for part in w.split('-'))


def polish_display(s):
    """Light display-only clean-up for mixed-case official names (officialName is untouched)."""
    s = re.sub(r'\s+And\s+', ' and ', s)
    s = s.replace('(ai)', '(AI)').replace('(Ai)', '(AI)')
    s = re.sub(r'\(([a-z][A-Za-z ]*)\)', lambda m: '(' + ' '.join(w[:1].upper() + w[1:] for w in m.group(1).split()) + ')', s)
    return s


def smart_title(s):
    # Title-case ALL-CAPS official strings while preserving hyphenated words and acronyms.
    s = s.strip().rstrip('.')
    if not s:
        return s
    if not s.isupper():
        return polish_display(s)
    out = []
    for i, w in enumerate(s.split()):
        lw = w.lower()
        if i > 0 and lw in SMALL_WORDS:
            out.append(lw)
        elif lw in ('ai', 'ml', 'iot', 'ict'):
            out.append(w.upper())
        else:
            out.append(_title_word(w))
    return polish_display(' '.join(out))


def clean_programme_name(raw, code):
    s = raw.strip()
    s = re.sub(r'^' + re.escape(code) + r'\s*[-–]\s*', '', s, flags=re.I)
    s = re.sub(r'^Diploma\s+in\s+', '', s, flags=re.I)
    s = smart_title(s.strip().rstrip('.'))
    # Normalise a few official spellings only for display; officialName keeps the source text.
    s = s.replace('Engginering', 'Engineering').replace('Enginnering', 'Engineering')
    s = re.sub(r'\bEngg\.?$', 'Engineering', s)
    s = s.replace('Tele-communication', 'Telecommunication').replace('Tele-Communication', 'Telecommunication')
    s = s.replace('Mining and Mine surveying', 'Mining & Mine Surveying')
    s = s.replace('Mining and Mine Surveying', 'Mining & Mine Surveying')
    s = s.replace('Civil and Rural Engineering', 'Civil & Rural Engineering')
    s = s.replace('(ai)', '(AI)').replace('(Ai)', '(AI)')
    return s.strip()


def component_defs(x):
    comps = []
    rules = []
    defs = [
        ('FA-TH', 'fa-th', x['faThMax'], None, 'Formative Assessment - Theory (FA-TH)', False),
        ('SA-TH', 'sa-th', x['saThMax'], None, 'Summative Assessment - Theory (SA-TH)', False),
        ('FA-PR', 'fa-pr', x['faPrMax'], x['faPrMin'], 'Formative Assessment - Practical (FA-PR)', None),
        ('SA-PR', 'sa-pr', x['saPrMax'], x['saPrMin'], 'Summative Assessment - Practical (SA-PR)', None),
        ('SLA', 'sla', x['slaMax'], x['slaMin'], 'Self Learning Assessment (SLA)', None),
    ]
    for key, cid, mx, mn, label, _ in defs:
        if mx is None:
            continue
        separate = mn is not None
        comps.append({
            'id': cid, 'key': key, 'label': label, 'max': clean_num(mx),
            'min': clean_num(mn) if separate else None,
            'contributesToTotal': True,
            'separatePassingRequired': bool(separate),
            'allowDecimal': False,
        })
    # Theory aggregate passing rule (official "Theory Total / Min" column)
    theory_keys = [c['key'] for c in comps if c['key'] in ('FA-TH', 'SA-TH')]
    if x['thTotal'] is not None and x['thMin'] is not None:
        assert theory_keys, f"Theory min without theory components: {x['code']}"
        rules.append({
            'id': 'theory-aggregate', 'type': 'aggregate_min',
            'label': f"Theory aggregate ({' + '.join(theory_keys)}) - minimum {clean_num(x['thMin'])}",
            'components': theory_keys, 'min': clean_num(x['thMin']),
        })
    for key, cid, mx, mn, label, _ in defs:
        if key in ('FA-PR', 'SA-PR', 'SLA') and mx is not None and mn is not None:
            rules.append({
                'id': cid + '-min', 'type': 'component_min',
                'label': f"{key} minimum",
                'components': [key], 'min': clean_num(mn),
            })
    return comps, rules


def clean_num(v):
    if v is None:
        return None
    return int(v) if float(v).is_integer() else v


def build_subject(x, scheme_id, scheme_short, program, semester_no, doc_title):
    comps, rules = component_defs(x)
    total = sum(c['max'] for c in comps)
    assert x['totalMarks'] is not None and abs(total - x['totalMarks']) < 0.01, (x['code'], total, x['totalMarks'])
    subj = OrderedDict()
    subj['id'] = f"{x['code'].lower()}"
    subj['title'] = ' '.join(x['title'].split())
    subj['abbr'] = x['abbr']
    subj['code'] = x['code']
    subj['type'] = x['type']
    subj['credits'] = clean_num(x['credits'])
    subj['totalMaximumMarks'] = total
    subj['components'] = comps
    subj['passRules'] = rules
    subj['source'] = {
        'documentTitle': doc_title,
        'documentUrl': SCHEME_API,
        'locator': f"Official scheme table - Semester {semester_no}, Sr. No. {x.get('srNo', '')}".strip(),
        'pages': [],
        'verificationMethod': 'Official curriculum HTML table fetched from MSBTE scheme API; values reconciled with the official table total row.',
        'verified': True,
        'retrievedAt': RETRIEVED,
    }
    return subj


ROMAN_OR_ARABIC = {'i': 1, 'ii': 2, 'iii': 3, 'iv': 4, '1': 1, '2': 2, '3': 3, '4': 4}


def clean_group_label(raw, idx):
    """Canonical display label for an elective group (officialLabel keeps the source text)."""
    if raw is None:
        return f'Elective {idx}'
    s = re.sub(r'\s*\(\s*[^)]*\)\s*$', '', raw).strip()
    s = re.sub(r'\s+', ' ', s).replace('Elevtive', 'Elective')
    m = re.match(r'^elective(?:\s*course)?[\s\-]*(i{1,3}|iv|1|2|3|4)?$', s, re.I)
    if m:
        suffix = (m.group(1) or '').lower()
        n = ROMAN_OR_ARABIC.get(suffix, idx)
        return f'Elective {n}'
    if s.lower() in ('', 'other', 'elective', 'elective course', 'compulsory'):
        return f'Elective {idx}'
    return re.sub(r'\s*-\s*', '-', s.strip(' -'))


def parse_table_for_generation(path, scheme_id):
    """Re-parse raw table including official label, total row and table index.

    Only tables whose first row carries a SEMESTER/YEAR label are returned, mirroring
    parse_k.parse() (some source pages contain extra layout tables).
    """
    soup_raw = open(path, encoding='utf-8', errors='ignore').read()
    all_tables = BeautifulSoup(soup_raw, 'html.parser').find_all('table')
    raw_tables = []
    for t in all_tables:
        first = t.find('tr')
        head = ' '.join(first.get_text(' ', strip=True).split()) if first else ''
        if re.search(r'(SEMESTER|YEAR)\s*:\s*(\w+)', head, re.I):
            raw_tables.append(t)
    parsed = parse(path)
    assert len(raw_tables) == len(parsed), (path, len(raw_tables), len(parsed))
    for t, (label, _) in zip(raw_tables, parsed):
        first = t.find('tr')
        head = ' '.join(first.get_text(' ', strip=True).split()) if first else ''
        m = re.search(r'(SEMESTER|YEAR)\s*:\s*(\w+)', head, re.I)
        assert m and (m.group(1).upper() + ':' + m.group(2).upper()) == label, (path, label, head)
    return raw_tables, parsed


def official_table_info(raw_table):
    """Extract the official Total row using the same expanded 26-column grid as the parser."""
    from parse_k import parse_table, num as parse_num
    grid = parse_table(raw_table)
    text = ' '.join(raw_table.get_text(' ', strip=True).split())
    offset = 7 if 'Diploma Awarding' in text else 6
    info = {}
    for row in grid:
        if not row:
            continue
        c0 = (row[0] or '').strip()
        nonempty = [x for x in row if x not in (None, '')]
        if c0.lower() == 'total' or (nonempty and len(set(nonempty)) == 1 and str(nonempty[0]).strip().lower() == 'total'):
            info['raw'] = row[offset:offset + 19]
            info['credits'] = parse_num(row[offset + 6])
            info['total'] = parse_num(row[offset + 18])
            break
    return info


def build_dataset(scheme_id, scheme_short, program, label, subs, sem_no, raw_table, table_idx):
    scheme_name = SCHEME_META[scheme_id]['name']
    doc_title = f"MSBTE {scheme_name} Curriculum - {program['displayName']} ({program['code']}) - Semester {sem_no}"
    used_ids = set()
    compulsory = []
    groups = OrderedDict()
    group_counts = {}
    for x in subs:
        if x['group'] == 'compulsory':
            s = build_subject(x, scheme_id, scheme_short, program, sem_no, doc_title)
            assert s['id'] not in used_ids, (program['code'], sem_no, s['id'])
            used_ids.add(s['id'])
            compulsory.append(s)
        else:
            g = x['groupLabel']
            groups.setdefault(g, []).append(x)
    elective_groups = []
    for gi, (raw_label, opts) in enumerate(groups.items(), start=1):
        gid = f'group-{gi}'
        options = []
        for x in opts:
            s = build_subject(x, scheme_id, scheme_short, program, sem_no, doc_title)
            assert s['id'] not in used_ids, (program['code'], sem_no, s['id'])
            used_ids.add(s['id'])
            options.append(s)
        label_clean = clean_group_label(raw_label, gi)
        elective_groups.append(OrderedDict([
            ('id', gid),
            ('label', label_clean),
            ('officialLabel', ' '.join(raw_label.split())),
            ('choose', 1),
            ('options', options),
        ]))
    for gi, g in enumerate(elective_groups, start=1):
        g['label'] = g['label'].strip()
        if not g['label']:
            g['label'] = f'Elective {gi}'
    total_credits = sum(s['credits'] or 0 for s in compulsory) + sum((g['options'][0]['credits'] or 0) * g['choose'] for g in elective_groups)
    total_max = sum(s['totalMaximumMarks'] for s in compulsory) + sum(g['options'][0]['totalMaximumMarks'] * g['choose'] for g in elective_groups)
    official = official_table_info(raw_table)
    assert official.get('total') is not None, (program['code'], label, official)
    assert abs(total_max - official['total']) < 0.01, (program['code'], label, total_max, official)
    assert abs(total_credits - official['credits']) < 0.01, (program['code'], label, total_credits, official)
    ds = OrderedDict()
    ds['id'] = f"{scheme_id}:{program['branchId']}:sem-{sem_no}"
    ds['schemeId'] = scheme_id
    ds['scheme'] = scheme_name
    ds['schemeShortName'] = scheme_short
    ds['branchId'] = program['branchId']
    ds['branch'] = program['displayName']
    ds['branchCode'] = program['code']
    ds['programmeOfficialName'] = program['officialName']
    ds['semester'] = sem_no
    ds['semesterLabel'] = f'Semester {sem_no}'
    ds['pattern'] = 'semester'
    ds['academicYear'] = ACADEMIC_YEAR
    ds['status'] = 'complete'
    ds['issues'] = []
    ds['totalCredits'] = clean_num(total_credits)
    ds['totalMaximumMarks'] = clean_num(total_max)
    ds['officialTotals'] = {'credits': clean_num(official['credits']), 'maximumMarks': clean_num(official['total'])}
    ds['source'] = {
        'documentTitle': doc_title,
        'documentUrl': SCHEME_API,
        'portalUrl': CURRICULUM_PORTAL,
        'request': {'scheme': scheme_short, 'course_code': program['code']},
        'locator': f'Official {scheme_short}-Scheme scheme table: Semester {sem_no}, {program["code"]}',
        'pages': [],
        'verified': True,
        'verifiedAt': RETRIEVED,
        'verificationNote': 'Parsed from the official MSBTE curriculum scheme table; subject component maxima, theory totals, credits and the semester total row were reconciled programmatically. No values were inferred.',
    }
    ds['subjects'] = compulsory
    ds['electiveGroups'] = elective_groups
    return ds


def main():
    os.makedirs(PUBLIC_DATA, exist_ok=True)
    # Clear previous generated data
    for p in glob.glob(os.path.join(PUBLIC_DATA, '**', '*.json'), recursive=True):
        os.remove(p)

    k_progs = json.load(open(os.path.join(RAW, 'programs_k.json'), encoding='utf-8'))
    f_progs = json.load(open(os.path.join(RAW, 'programs_f.json'), encoding='utf-8'))

    programmes = []
    seen_slugs = {}
    datasets_index = []
    source_registry = []

    def register_program(scheme_id, code, raw_name, category):
        scheme_short = SCHEME_META[scheme_id]['sourceScheme']
        display = clean_programme_name(raw_name, code)
        base = slugify(display)
        # Ensure unique branch IDs across all schemes: F uses f- prefix only if collision with K programme
        branch_id = base
        key = (scheme_id, branch_id)
        assert key not in seen_slugs, (key, raw_name)
        seen_slugs[key] = True
        return {'branchId': branch_id, 'code': code, 'officialName': raw_name, 'displayName': display, 'category': category}

    # Supported scheme datasets
    by_scheme = {'k-scheme': k_progs, 'f-scheme': f_progs}
    for scheme_id in ['k-scheme', 'f-scheme']:
        scheme_short = SCHEME_META[scheme_id]['sourceScheme']
        for category, arr in by_scheme[scheme_id].items():
            for rawp in arr:
                program = register_program(scheme_id, rawp['program_code'], rawp['program_name'], category)
                raw_path = os.path.join(RAW, scheme_short.lower(), rawp['program_code'] + '.html')
                raw_tables, parsed = parse_table_for_generation(raw_path, scheme_id)
                sem_tables = []
                annual_tables = []
                for ti, (label, subs) in enumerate(parsed):
                    kind, ordv = label.split(':')
                    if kind == 'SEMESTER' and ordv in ORDINALS:
                        sem_tables.append((ORDINALS[ordv], subs, raw_tables[ti], label, ti))
                    elif kind == 'YEAR':
                        annual_tables.append((ORDINALS.get(ordv, 0), len(subs), label))
                available = sorted(s for s, _, _, _, _ in sem_tables)
                programme = OrderedDict()
                programme['id'] = program['branchId']
                programme['name'] = program['displayName']
                programme['officialName'] = program['officialName']
                programme['abbreviation'] = program['code']
                programme['programCode'] = program['code']
                programme['category'] = category.strip()
                prog_scheme = OrderedDict()
                prog_scheme['id'] = scheme_id
                prog_scheme['name'] = SCHEME_META[scheme_id]['name']
                prog_scheme['programmeCode'] = program['code']
                prog_scheme['applicableAdmissionYears'] = SCHEME_META[scheme_id]['applicableAdmissionYears']
                prog_scheme['availableSemesters'] = available
                if sem_tables:
                    prog_scheme['verificationStatus'] = 'verified'
                    prog_scheme['academicYear'] = ACADEMIC_YEAR
                    prog_scheme['datasetCount'] = len(available)
                    prog_scheme['sourceUrl'] = SCHEME_META[scheme_id]['sourceUrl']
                    prog_scheme['pattern'] = 'semester'
                else:
                    prog_scheme['verificationStatus'] = 'not-available-semester'
                    prog_scheme['pattern'] = 'annual'
                    prog_scheme['availableSemesters'] = []
                    prog_scheme['reason'] = f'Official curriculum is published in annual-pattern tables ({", ".join(t[2].replace("YEAR:", "Year ").title() for t in annual_tables)}); it is not a semester-based curriculum and is not included in the semester calculator.'
                    prog_scheme['sourceUrl'] = SCHEME_META[scheme_id]['sourceUrl']
                programme['schemes'] = [prog_scheme]
                programmes.append(programme)

                if not sem_tables:
                    source_registry.append({
                        'schemeId': scheme_id, 'programmeCode': program['code'], 'programme': program['displayName'],
                        'status': 'not-available-semester', 'sourceUrl': SCHEME_API,
                        'note': prog_scheme['reason'], 'rawTables': [{'label': t[2], 'subjectRows': t[1]} for t in annual_tables],
                    })
                    continue

                for sem_no, subs, raw_table, label, ti in sem_tables:
                    ds = build_dataset(scheme_id, scheme_short, program, label, subs, sem_no, raw_table, ti)
                    outdir = os.path.join(PUBLIC_DATA, scheme_id, program['branchId'])
                    os.makedirs(outdir, exist_ok=True)
                    outfile = os.path.join(outdir, f'sem-{sem_no}.json')
                    with open(outfile, 'w', encoding='utf-8') as fh:
                        json.dump(ds, fh, ensure_ascii=False, indent=2)
                        fh.write('\n')
                    dataset_count = len([s for s in ds['subjects']]) + sum(len(g['options']) for g in ds['electiveGroups'])
                    datasets_index.append({
                        'schemeId': scheme_id, 'branchId': program['branchId'], 'semester': sem_no,
                        'branch': program['displayName'], 'branchCode': program['code'],
                        'totalMaximumMarks': ds['totalMaximumMarks'], 'totalCredits': ds['totalCredits'],
                        'subjects': dataset_count, 'compulsory': len(ds['subjects']),
                        'electiveGroups': len(ds['electiveGroups']), 'path': f'data/{scheme_id}/{program["branchId"]}/sem-{sem_no}.json',
                    })
                    source_registry.append({
                        'schemeId': scheme_id, 'programmeCode': program['code'], 'programme': program['displayName'],
                        'semester': sem_no, 'status': 'verified', 'sourceDocument': ds['source']['documentTitle'],
                        'sourceUrl': SCHEME_API, 'request': ds['source']['request'], 'locator': ds['source']['locator'],
                        'pages': [], 'retrievedAt': RETRIEVED, 'file': f'public/data/{scheme_id}/{program["branchId"]}/sem-{sem_no}.json',
                        'officialTableTotal': ds['officialTotals'],
                    })

    # I-Scheme pending inventory
    i_courses_html = open(os.path.join(RAW, 'courses_i.html'), encoding='utf-8', errors='ignore').read()
    i_soup = BeautifulSoup(i_courses_html, 'html.parser')
    i_codes = []
    for og in i_soup.find_all('optgroup'):
        for o in og.find_all('option'):
            if o.get('value'):
                i_codes.append((o.get('value'), o.get_text(' ', strip=True)))
    for code, raw_name in i_codes:
        display = clean_programme_name(raw_name, code)
        branch_id = slugify(display)
        html_path = os.path.join(RAW, 'i', code + '.html')
        sems = []
        subject_count = 0
        if os.path.exists(html_path):
            txt = ' '.join(BeautifulSoup(open(html_path, encoding='utf-8', errors='ignore').read(), 'html.parser').get_text(' ', strip=True).split())
            for m in re.finditer(r'Semester\s*:\s*(\d+)', txt, re.I):
                n = int(m.group(1))
                if n not in sems:
                    sems.append(n)
            soup_i = BeautifulSoup(open(html_path, encoding='utf-8', errors='ignore').read(), 'html.parser')
            for tr in soup_i.find_all('tr'):
                tds = tr.find_all('td')
                if tds and re.match(r'^\d+$', tds[0].get_text(strip=True)) and tr.find('a'):
                    subject_count += 1
        # Avoid collisions inside the I-scheme list (e.g. duplicate display names)
        if any(p['id'] == branch_id and any(sc['id'] == 'i-scheme' for sc in p['schemes']) for p in programmes):
            branch_id = branch_id + '-i'
        programme = OrderedDict()
        programme['id'] = branch_id
        programme['name'] = display
        programme['officialName'] = raw_name
        programme['abbreviation'] = code
        programme['programCode'] = code
        programme['category'] = 'AICTE Diploma Programme'
        sc = OrderedDict()
        sc['id'] = 'i-scheme'
        sc['name'] = 'I-Scheme'
        sc['programmeCode'] = code
        sc['applicableAdmissionYears'] = SCHEME_META['i-scheme']['applicableAdmissionYears']
        sc['availableSemesters'] = sorted(sems)
        sc['verificationStatus'] = 'needs-verification'
        sc['sourceUrl'] = CURRICULUM_PORTAL
        sc['reason'] = 'Official curriculum portal lists the programme and semester subject lists, but the linked scheme tables are scanned image PDFs. Assessment components, credits and passing minima have not yet been independently verified, so no calculator dataset is published.'
        sc['officialSubjectListingsFound'] = subject_count
        programme['schemes'] = [sc]
        programmes.append(programme)
        source_registry.append({
            'schemeId': 'i-scheme', 'programmeCode': code, 'programme': display,
            'status': 'needs-verification', 'sourceUrl': CURRICULUM_PORTAL,
            'availableSemesters': sorted(sems), 'officialSubjectListingsFound': subject_count,
            'note': sc['reason'],
        })

    # J-Scheme (Pharmacy) pending inventory
    j_display = 'Pharmacy'
    programme = OrderedDict()
    programme['id'] = 'pharmacy'
    programme['name'] = j_display
    programme['officialName'] = 'PH - Pharmacy'
    programme['abbreviation'] = 'PH'
    programme['programCode'] = 'PH'
    programme['category'] = 'Pharmacy'
    sc = OrderedDict()
    sc['id'] = 'j-scheme'
    sc['name'] = 'J-Scheme'
    sc['programmeCode'] = 'PH'
    sc['applicableAdmissionYears'] = []
    sc['availableSemesters'] = []
    sc['verificationStatus'] = 'needs-verification'
    sc['sourceUrl'] = 'https://econtent.msbte.edu.in/curriculum_search/J_Scheme_Files/index.php?id=al9zY2hlbWVfcGgucGRm'
    sc['reason'] = 'The official J-Scheme curriculum is a 99-page scanned PDF. Its structure, assessment pattern and passing rules have not yet been independently verified, so no calculator dataset is published.'
    programme['schemes'] = [sc]
    programmes.append(programme)
    source_registry.append({
        'schemeId': 'j-scheme', 'programmeCode': 'PH', 'programme': j_display,
        'status': 'needs-verification', 'sourceUrl': sc['sourceUrl'],
        'note': sc['reason'],
    })

    # Sort programmes: verified K/F first in official order, then pending I (A-Z by code), then J.
    # Keep programmes already in order; compute stats.
    scheme_counts = OrderedDict()
    for sid, meta in SCHEME_META.items():
        scheme_counts[sid] = {'programmes': 0, 'verifiedProgrammes': 0, 'pendingProgrammes': 0, 'datasets': 0, 'annualOnly': 0}
    for p in programmes:
        for sc in p['schemes']:
            c = scheme_counts[sc['id']]
            c['programmes'] += 1
            if sc['verificationStatus'] == 'verified':
                c['verifiedProgrammes'] += 1
                c['datasets'] += len(sc.get('availableSemesters', []))
            else:
                c['pendingProgrammes'] += 1
                if sc['verificationStatus'] == 'not-available-semester':
                    c['annualOnly'] += 1
    stats = OrderedDict()
    stats['identifiedProgrammeListings'] = len(programmes)
    stats['schemes'] = 4
    stats['verifiedDatasets'] = len(datasets_index)
    stats['verifiedSubjectsIncludingElectiveOptions'] = sum(d['subjects'] for d in datasets_index)
    stats['verifiedCompulsorySubjects'] = sum(d['compulsory'] for d in datasets_index)
    stats['verifiedElectiveOptions'] = sum(d['subjects'] - d['compulsory'] for d in datasets_index)
    stats['verifiedElectiveGroups'] = sum(d['electiveGroups'] for d in datasets_index)
    stats['pendingProgrammeSchemes'] = sum(1 for p in programmes for sc in p['schemes'] if sc['verificationStatus'] != 'verified')
    stats['verifiedProgrammeSchemes'] = sum(1 for p in programmes for sc in p['schemes'] if sc['verificationStatus'] == 'verified')
    stats['annualOnlyProgrammeSchemes'] = sum(1 for p in programmes for sc in p['schemes'] if sc['verificationStatus'] == 'not-available-semester')
    stats['retrievedAt'] = RETRIEVED

    inventory = OrderedDict()
    inventory['meta'] = {
        'project': 'MSBTE Marks Calculator',
        'generatedAt': RETRIEVED,
        'primarySource': CURRICULUM_PORTAL,
        'schemeApi': SCHEME_API,
        'scopeNote': 'Calculator datasets are published only for verified official semester tables. I-Scheme and J-Scheme programme listings are inventoried, but their scanned scheme PDFs have not yet been independently verified. Annual-pattern curricula (Mining Engineering, Mining & Mine Surveying) are recorded but not represented as semesters.',
        'statusVocabulary': {
            'verified': 'Every subject row, component maximum, minimum and total reconciled with the official scheme table.',
            'needs-verification': 'Officially listed; assessment data not yet independently verified. No calculator published.',
            'not-available-semester': 'Officially published as an annual-pattern curriculum; not available as semester data.',
            'officially-unpublished': 'No official table for this semester was found on the curriculum portal (e.g. newly introduced programmes).',
        },
        'stats': stats,
        'schemeCounts': scheme_counts,
        'datasets': datasets_index,
    }
    inventory['schemes'] = list(SCHEME_META.values())
    inventory['programmes'] = programmes

    inv_path_research = os.path.join(ROOT, 'research', 'msbte-program-inventory.json')
    inv_path_src = os.path.join(ROOT, 'src', 'data', 'inventory.json')
    os.makedirs(os.path.dirname(inv_path_src), exist_ok=True)
    for path in (inv_path_research, inv_path_src):
        with open(path, 'w', encoding='utf-8') as fh:
            json.dump(inventory, fh, ensure_ascii=False, indent=2)
            fh.write('\n')
    with open(os.path.join(ROOT, 'research', 'source-registry.json'), 'w', encoding='utf-8') as fh:
        json.dump(OrderedDict([
            ('meta', {'retrievedAt': RETRIEVED, 'primarySource': CURRICULUM_PORTAL, 'schemeApi': SCHEME_API,
                      'note': 'Source registry for every verified semester dataset and recorded pending programme-scheme combination.'}),
            ('sources', source_registry),
        ]), fh, ensure_ascii=False, indent=2)
        fh.write('\n')
    print(json.dumps(stats, indent=2))
    print('scheme counts:', json.dumps(scheme_counts, indent=2))
    print('programmes:', len(programmes), 'datasets:', len(datasets_index))


if __name__ == '__main__':
    main()
