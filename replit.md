# NHG Health E3 Conference Navigator

## Overview
A mobile-first web application for attendees of the NHG Health E3 Conference 2026 (April 15-16) at the Centre for Healthcare Innovation (CHI). The app helps conference-goers navigate sessions, filter by tracks, save favorites, and view venue information.

## Color Theme
Based on the E3 logo with vibrant colors:
- Primary: Orange (hsl 24 95% 55%) - buttons, links, highlights
- Accent: Cyan (hsl 190 90% 45%) - secondary accents
- Chart colors: Orange, Cyan, Purple, Pink, Teal
- Dark mode: Navy/dark blue backgrounds

## Project Structure
```
├── attached_assets/        # Conference assets
│   ├── e3_logo.png        # Main E3 logo
│   └── e3_banner.png      # Header banner
├── client/                 # Frontend React application
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   │   ├── DaySelector.tsx    # Day 1/Day 2 toggle
│   │   │   ├── Header.tsx         # Navigation header with E3 banner
│   │   │   ├── SessionCard.tsx    # Session list item
│   │   │   ├── SessionDetail.tsx  # Full session modal
│   │   │   ├── ThemeToggle.tsx    # Light/dark mode toggle
│   │   │   └── TrackFilter.tsx    # Track filter buttons
│   │   ├── hooks/          # Custom React hooks
│   │   │   ├── useFavorites.tsx   # Favorites management (localStorage)
│   │   │   └── useTheme.tsx       # Theme management
│   │   ├── pages/          # Page components
│   │   │   ├── Home.tsx           # Landing page with E3 branding
│   │   │   ├── Schedule.tsx       # Main schedule view
│   │   │   ├── Favorites.tsx      # Saved sessions view
│   │   │   └── Venues.tsx         # Venue information
│   │   └── lib/            # Utilities
│   │       ├── utils.ts           # Helper functions
│   │       └── queryClient.ts     # React Query setup
├── server/                 # Express backend
│   ├── routes.ts           # API endpoints
│   └── storage.ts          # In-memory data storage
├── shared/                 # Shared types and data
│   ├── schema.ts           # TypeScript types and Zod schemas
│   └── conferenceData.ts   # Conference sessions, tracks, venues
```

## Key Features
1. **Schedule View** - Browse all sessions by day with search and track filtering
2. **Session Details** - View full session info including speakers, venue, synopsis
3. **Favorites** - Save sessions to personal schedule (stored in localStorage)
4. **Venue Guide** - View venue locations and navigation tips
5. **Dark Mode** - Toggle between light and dark themes
6. **Self Check-In** - Attendees scan QR codes to check in to sessions
7. **Admin Dashboard** - Admin panel for capacity management and attendance tracking
8. **Live Capacity Display** - Real-time seat availability shown on session cards (green/orange/red)
9. **Live Q&A** - Attendees can ask questions during sessions, upvote popular questions
10. **Session Feedback** - Rate sessions and speakers (1-5 stars with optional comments)
11. **Q&A Full-Screen Display** - Presentation view for audience showing focused question and vote rankings
12. **Q&A QR Codes** - Session-specific QR codes for attendees to submit questions
13. **AI Conference Chatbot** - RAG-powered assistant to help attendees find information about sessions, speakers, and venues

## AI Chatbot System
- **RAG-Powered Assistant**: Uses conference guide content to answer attendee questions
- **Conversational Context**: Maintains conversation history per session (not one-shot)
- **Light Model**: Uses gpt-5-nano via direct OpenAI API - fastest and most cost-effective GPT-5 model
- **Streaming Responses**: Real-time streaming with SSE for responsive UX
- **Admin Toggle**: Enable/disable chatbot from Admin Dashboard → Settings tab
- **Conference Context**: Full knowledge of all sessions, speakers, tracks, venues, and schedule
- **Draggable Button**: AI Guide button can be dragged to any position (saved in localStorage)
- **Auto-scroll**: Chat automatically scrolls to show new responses
- **Topic Restriction**: Only answers E3 conference questions, redirects off-topic queries
- **Components**:
  - `client/src/components/Chatbot.tsx` - Floating chat UI component
  - `server/conferenceContext.ts` - PDF text extraction for RAG context
  - Chat history stored in PostgreSQL (chatMessages table)
  - App settings stored in PostgreSQL (appSettings table)

## Check-In System
- **QR Code Check-In**: Each session has a QR code that attendees scan to check in
- **Capacity Tracking**: Real-time tracking of session attendance with max capacity limits
- **Admin Dashboard** (/admin): Protected admin panel with:
  - Overview stats (total attendees, check-ins, occupancy)
  - Session capacity management with QR code generation
  - Attendee list view
  - Per-session check-in viewer
- **Admin Access**: Password-based authentication using ADMIN_PASSWORD secret
  - Supports multiple concurrent admin logins (localStorage-based per browser)
  - Settings tab includes reset options for: check-ins, capacity, feedback, Q&A questions, and all data

## Booth Stamp Redemption System
- **20 Default Booths**: Pre-populated with booths (Medical Simulation, AI in Healthcare, VR Lab, etc.)
- **Stamp Collection**: Attendees scan booth QR codes and enter their name + work email to collect stamps
- **Configurable Stamps Required**: Admin can set stamps needed for redemption (1-50, default 5) via Settings tab
- **Redemption Flow**: Users must go to Redemption Booth and show admin before submitting redemption request
- **Duplicate Prevention**: Same work email can only redeem once
- **Auto-fill**: Name and email are saved locally and auto-fill on subsequent booth scans and redemption
- **Automatic Reset Sync**: When admin resets stamps, all users' localStorage is automatically cleared on next visit
- **Admin Booths Tab**: Manage booths, view/copy QR codes, see redemption records, booth analytics with Excel export
- **Pages**:
  - `/booth/:qrCode` - Stamp collection page (visitors enter name + work email)
  - `/stamps` - View collected stamps and redemption progress
- **Visual Stamp Progress**: Progress bar showing stamps collected vs total booths
- **localStorage Keys**: `e3_stamp_visitor` (email/name), `e3_local_stamps` (stamps), `e3_redemption` (redemption), `e3_last_reset` (reset sync)
- **API Routes**:
  - GET `/api/booths` - List all booths
  - GET `/api/booths/qr/:qrCode` - Get booth by QR code
  - POST `/api/stamps` - Collect a stamp { visitorEmail, visitorName, boothId }
  - GET `/api/stamps/:email` - Get stamps, progress, and redemption status
  - POST `/api/redeem` - Redeem prize { workEmail, visitorName }
  - GET `/api/settings/stamps-required` - Get configurable stamps required setting
  - PUT `/api/settings/stamps-required` - Update stamps required (admin)
  - GET `/api/settings/stamps-reset` - Get reset timestamp for localStorage sync
  - GET `/api/admin/redemptions` - List all redemptions (admin)
  - GET `/api/admin/booth-stats` - Get booth visitor analytics (admin)
  - DELETE `/api/admin/reset/stamps` - Reset all stamps, redemptions, and trigger client localStorage clear

## Routing Pattern
- **Special Routes** (handled at AppContent level with useRoute): CheckIn, Admin, QADisplay, BoothScan
- **Standard Routes** (in MainRouter Switch): Home, Schedule, Favorites, Venues, Stamps
- Pages with route parameters that need useRoute to extract params must be handled at AppContent level

## Tech Stack
- **Frontend**: React, TypeScript, Tailwind CSS, shadcn/ui, wouter
- **Backend**: Express.js with PostgreSQL database
- **Auth**: Replit Auth (OpenID Connect)
- **State**: React Query, localStorage for favorites
- **Database**: PostgreSQL with Drizzle ORM

## Conference Data
- **Days**: April 15-16, 2026
- **Tracks**: Plenary, Admin, AINE (AI in Education), EDU FUNdamentals, EduResearch, HuMe, Simulation & Innovation, Informatics, IPE
- **Venues**: CHI Auditorium (L4), CHI Main, 3DPC (L1), SIMTAC (L8), SSTC (ICH B2)

## Running the App
```bash
npm run dev
```
The app runs on port 5000 with the frontend and backend served together.
