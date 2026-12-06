# API Reference

All protected routes require an authenticated `nexus_session` HTTP-only cookie.

| Endpoint | Methods | Purpose |
| --- | --- | --- |
| `/api/health` | `GET` | Server, DB, intelligence source count, and AI config status |
| `/api/auth/register` | `POST` | Register account & provision universe |
| `/api/auth/login` | `POST` | Authenticate & set session cookie |
| `/api/auth/logout` | `POST` | Revoke session & clear cookie |
| `/api/auth/me` | `GET` | Current user, profile, and preferences |
| `/api/auth/password-reset` | `POST` | Generate or confirm password recovery token |
| `/api/dashboard` | `GET, PATCH` | Sanctuary overview, deadlines, capacity alerts, notifications |
| `/api/lyra/chat` | `POST` | Multimodal LYRA conversation + agent routing + tool execution |
| `/api/lyra/conversations` | `GET` | Conversation history & agent execution logs |
| `/api/memories` | `GET, POST, PATCH, DELETE` | User-controlled 5-layer memory CRUD |
| `/api/tasks` | `GET, POST, PATCH, DELETE` | Tasks & subtasks CRUD + XP award |
| `/api/goals` | `GET, POST, PATCH, DELETE` | Goals, milestones, dependencies |
| `/api/habits` | `GET, POST, PATCH` | Supportive habits, non-punitive logging, pause toggle |
| `/api/calendar` | `GET, POST, DELETE` | Calendar focus & deadline events |
| `/api/academics` | `GET, POST, PATCH` | Semesters, subjects, exams, verified study sessions |
| `/api/career` | `GET, POST, PATCH` | Engineering & portfolio projects |
| `/api/knowledge` | `GET, POST, PATCH, DELETE` | Notes, study plans, spaced-repetition reviews |
| `/api/uploads` | `GET, POST, DELETE` | Validated user-scoped document & image uploads |
| `/api/rpg` | `GET, POST` | Skills, quests, achievements, Treasury shop, financial simulations |
| `/api/intelligence` | `GET, POST` | World Intelligence feed, live source sync, bookmark/promote |
| `/api/opportunities` | `GET, POST, PATCH` | Opportunity pipeline, participation plans, networking contacts |
| `/api/mentor` | `GET, POST` | Daily / Weekly / Monthly mentor briefings |
| `/api/compass` | `GET, POST, PATCH` | Journal, Thinking Gym, Belief Lab, Decision Observatory, Identity, Timeline |
| `/api/settings` | `GET, PATCH, DELETE` | Profile/preferences, audit logs, JSON data export, account deletion |
| `/api/integrations` | `GET` | Real configuration status & setup guides for external integrations |
