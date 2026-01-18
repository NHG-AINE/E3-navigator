import { sessions, tracks, venues } from "@shared/conferenceData";

export const conferenceContext = `
# E3 Conference Programme Guide
## Excellence in Education for Educators (E3) Conference 2026
## Venue: Centre for Healthcare Innovation (CHI)
## Dates: 15-16 April 2026 (Wednesday-Thursday)
## Information correct as of 15 January 2026

### Event Overview
The E3 Conference is a healthcare education conference focused on teaching, learning, and innovation in medical education. It features workshops, plenaries, and hands-on sessions across multiple tracks.

### Conference Tracks
${tracks.map(t => `- **${t.name}** (${t.shortName}): ${t.description || ''}`).join('\n')}

### Venues
${venues.map(v => `- **${v.name}** (${v.shortName}): ${v.level}, ${v.building}`).join('\n')}

### Day 1 Schedule - 15 April 2026 (Wednesday)
**Morning:**
- 0800-0900: Registration
- 0900-1005: Opening Plenaries at CHI Auditorium
  - Plenary 1: "Teaching Uncertainty & Care Ethics in Medical Education" by Asst Prof Michelle Chiang
  - Plenary 2: "Clinicians in the Role of a Friend" by A/Prof Devanand Anantham
  - Panel Discussion
- 1005-1030: Tea Break
- 1030-1200: Morning Workshops

**Afternoon:**
- 1200-1300: Lunch Break (lunch not provided)
- 1300-1630: Afternoon Workshops

### Day 2 Schedule - 16 April 2026 (Thursday)
**Morning:**
- 0900-1000: Plenary Sessions at CHI Auditorium
  - Plenary 3: "Teaching & Learning in the Age of AI" by Asst Prof Chow Minyang
  - Plenary 4: by Prof Joseph Sung
  - Panel Discussion
- 1000-1030: Tea Break
- 1030-1200: Morning Workshops

**Afternoon:**
- 1200-1300: Lunch Break (lunch not provided)
- 1300-1630: Afternoon Workshops
- 1630-1800: Shark Tank

### Sessions Details
${sessions.filter(s => !s.isBreak).map(s => {
  const track = tracks.find(t => t.id === s.trackId);
  const venue = venues.find(v => v.id === s.venueId);
  const speakers = s.speakers.length > 0 
    ? s.speakers.map(sp => `${sp.name} (${sp.title}) - ${sp.role}`).join('; ')
    : 'TBA';
  return `
**${s.title}**
- Day: ${s.day} (${s.date})
- Time: ${s.startTime} - ${s.endTime}
- Track: ${track?.name || 'N/A'}
- Venue: ${venue?.name || 'N/A'} (${venue?.level || ''})
- Speakers/Facilitators: ${speakers}
- Status: ${s.isFullySubscribed ? 'Fully Subscribed' : 'Open'}
- Synopsis: ${s.synopsis}
${s.notes ? `- Notes: ${s.notes}` : ''}`;
}).join('\n')}

### Key Themes and Topics
1. **AI in Medical Education** - Sessions on using AI tools, LLMs for clinical reasoning, designing teaching in the age of AI
2. **Administrative Automation** - GovTech tools (FormSG, Dashboard, RPA, UiPath)
3. **Teaching Methods** - Coaching, mentoring, feedback, blended learning, simulation-based teaching
4. **Assessment** - Programmatic assessment, Entrustable Professional Activities (EPAs)
5. **Research & Writing** - Grant writing, manuscript publishing, academic writing with AI
6. **Medical Humanities** - Empathy, shared decision making, patient partnership
7. **Clinical Informatics** - Microsoft Power Platform, NGEMR, analytics
8. **Simulation & Innovation** - 3D printing, surgical training, VR experiences

### Practical Information
- Registration opens at 0800 on both days
- Lunch is NOT provided - attendees should make their own arrangements
- Tea breaks are provided (1005-1030 on Day 1, 1000-1030 on Day 2)
- Some sessions are marked as "Fully Subscribed"
- Some sessions are chargeable for Non-NHG Health staff
- Duplicate sessions run across both days for some workshops
`;

export function getConferenceContext(): string {
  return conferenceContext;
}
