"""Turns the real place names into the game's fictional ones: the city becomes Smokestack and every
named street gets a near-identical spelling. Run it from the repo root after anything that rebuilds
data/world.json from the GIS layers. It is safe to run twice. Data credits ("City of Everett GIS")
are left alone on purpose, because they say where the map data really comes from."""
import json, re, sys

CITY = ('Everett', 'Smokestack')
# where a name stands for the city itself it is the full 'Smokestack City'; institutions keep the short form
CITY_FULL = {'Downtown Smokestack': 'Downtown Smokestack City'}
# neighbours on the county map (the I-420 signs in js/game.js use the same names: Emerald City, Bellinghamster, Mount Verdant, Raincouver BC)
NEIGHBOURS = {'"Marysville"': '"Merryville"', '"Seattle Hill Rd"': '"Emerald Hill Rd"'}
# whole street names; numbered streets stay as they are
STREETS = {
 'Pigeon Creek Rd':'Pidgeon Creek Rd','Grand Ave':'Grande Ave','E Grand Ave':'E Grande Ave','Hoyt Ave':'Hoyte Ave','Wetmore Ave':'Whetmore Ave',
 'State St':'Staite St','Cedar St':'Ceder St','Leonard Dr':'Lennard Dr','Pine St':'Pyne St','Maple St':'Mapel St','Chestnut St':'Chesnut St',
 'Highland Ave':'Hyland Ave','Fulton St':'Fullton St','Hill Ave':'Hille Ave','Wall St':'Walle St','Nassau St':'Nassaw St','Norton Ave':'Nortin Ave',
 'Lower Norton Ave':'Lower Nortin Ave','Spruance Blvd':'Sprewance Blvd','Baker Ave':'Bakker Ave','Rockefeller Ave':'Rockafeller Ave','Oakes Ave':'Oaks Ave',
 'Lombard Ave':'Lombart Ave','Rainier Ave':'Rainer Ave','Virginia Ave':'Verginia Ave','McDougall Ave':'MacDougal Ave','Summit Ave':'Sumit Ave',
 'Cleveland Ave':'Cleaveland Ave','Harrison Ave':'Harrisson Ave','Paine Ave':'Payne Ave','Gedney St':'Gedny St','Laurel Dr':'Lorrel Dr','Warren Ave':'Warrin Ave',
 'Tulalip Ave':'Tulalup Ave','Snohomish Ave':'Snohomash Ave','Bell Ave':'Belle Ave','Niles Ave':'Nyles Ave','Sevenich Dr':'Sevenick Dr','Federal Ave':'Federel Ave',
 'Vernon Ave':'Vernen Ave','California St':'Kalifornia St','Hewitt Ave':'Hewett Ave','Walnut St':'Wallnut St','Earl Ave':'Earle Ave','Friday Ave':'Fryday Ave',
 'Charles Ave':'Charls Ave','Clinton Pl':'Clintin Pl','High St':'Hye St','Bond St':'Bonde St','Kromer Ave':'Kroemer Ave','Sharon Crest':'Sharron Crest',
 'Smith Ave':'Smyth Ave','41St-Smith Iconnect St':'41St-Smyth Iconnect St','Terminal Ave':'Terminel Ave','Short St':'Shortt St','Fletcher Way':'Fletchar Way',
 'Pacific Ave':'Pacifik Ave','Colby Ave':'Kolby Ave','Broadway':'Broadwey','Riverfront Blvd':'Riverfrunt Blvd','Rucker Ave':'Rukker Ave','Edwards Ave':'Edwerds Ave',
 'Eclipse Mill Rd':'Eclypse Mill Rd','W Marine View Dr':'W Marina View Dr','Angle Ln':'Angel Ln','Railway Ave':'Railwey Ave',
}
# names distinctive enough to change wherever they stand alone ("born on Rucker", "Rucker Park")
WORDS = {'Hewitt':'Hewett','Colby':'Kolby','Rucker':'Rukker','Wetmore':'Whetmore','Rockefeller':'Rockafeller','Broadway':'Broadwey','Hoyt':'Hoyte',
         'Oakes':'Oaks','Lombard':'Lombart','McDougall':'MacDougal', CITY[0]:CITY[1]}
KEEP = ['Hewitt Heat','HEWITT HEAT','Hewitt heat','City of Everett','everettwa','Downtown Everett built','real Everett geometry']
_full = re.compile(r'(?<![A-Za-z])(' + '|'.join(re.escape(k) for k in sorted(STREETS, key=len, reverse=True)) + r')(?![A-Za-z])')
_word = re.compile(r'(?<![A-Za-z])(' + '|'.join(re.escape(k) for k in sorted(WORDS, key=len, reverse=True)) + r')(?![a-z])')
BASE = {k.rsplit(' ', 1)[0]: v.rsplit(' ', 1)[0] for k, v in STREETS.items() if ' ' in k}

def R(s):
    hold = {}
    for i, k in enumerate(KEEP):
        if k in s: s = s.replace(k, '\x00%d\x00' % i); hold[i] = k
    s = _full.sub(lambda m: STREETS[m.group(1)], s)
    s = _word.sub(lambda m: WORDS[m.group(1)], s)
    for a, b in CITY_FULL.items(): s = re.sub(re.escape(a) + r'(?! City)', b, s)
    for a, b in NEIGHBOURS.items(): s = s.replace(a, b)
    for i, k in hold.items(): s = s.replace('\x00%d\x00' % i, k)
    return s

def stop(s):  # bus stops shorten names: "Broadway & Wall"
    return ' & '.join(R(BASE[p]) if p in BASE else R(p) for p in s.split(' & '))

def walk(o):
    if isinstance(o, dict): return {k: (v if k == 'note' else walk(v)) for k, v in o.items()}  # the note names the real city on purpose
    if isinstance(o, list): return [walk(v) for v in o]
    return R(o) if isinstance(o, str) else o

def js(path, **kw):
    d = json.load(open(path)); return d

def main():
    n = 0
    w = json.load(open('data/world.json'))
    w['names'] = [R(x) for x in w['names']]
    c = json.load(open('data/county.json'))
    for p in c['places']:
        if p[0] == CITY[1]: p[0] = CITY[1] + ' City'
    json.dump(c, open('data/county.json', 'w'), separators=(',', ':'))
    for p in w['pois']: p[0] = R(p[0])
    for s in w['stops']: s[2] = stop(s[2])
    json.dump(w, open('data/world.json', 'w'), separators=(',', ':'))
    for f, indent in (('data/story.json', 1), ('data/city_info.json', None), ('data/county.json', None)):
        d = json.load(open(f)); d2 = walk(d)
        if d2 != d: n += 1
        json.dump(d2, open(f, 'w'), ensure_ascii=False, indent=indent, separators=None if indent else (',', ':'))
    for f in ('js/game.js', 'index.html'):
        t = open(f).read(); t2 = R(t)
        if t2 != t: n += 1; open(f, 'w').write(t2)
    print('renamed; files changed:', n)

if __name__ == '__main__': main()
