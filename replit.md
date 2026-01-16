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

## Tech Stack
- **Frontend**: React, TypeScript, Tailwind CSS, shadcn/ui, wouter
- **Backend**: Express.js with in-memory storage
- **State**: React Query, localStorage for favorites

## Conference Data
- **Days**: April 15-16, 2026
- **Tracks**: Plenary, Admin, AINE (AI in Education), EDU FUNdamentals, EduResearch, HuMe, Simulation & Innovation, Informatics, IPE
- **Venues**: CHI Auditorium (L4), CHI Main, 3DPC (L1), SIMTAC (L8), SSTC (ICH B2)

## Running the App
```bash
npm run dev
```
The app runs on port 5000 with the frontend and backend served together.
