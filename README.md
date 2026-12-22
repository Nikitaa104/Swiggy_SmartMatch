
<p align="center">
  <img width="1024" height="1024" alt="39552a73-a182-4ea7-8468-10f2c1333989" src="https://github.com/user-attachments/assets/7d2fd27b-c729-4de3-88b6-9d595292e2b5" />
</p>

<h1 align="center">🍊 Swiggy SmartMatch</h1>

<p align="center">
  <strong>Less planning. More munching.</strong><br />
  A campus-focused group food-ordering experience.<br />
  Food for Thought Challenge 2.0 — Swiggy
</p>

<p align="center">
  React · Vite · TypeScript · Tailwind CSS · Node.js · Express · PostgreSQL · Swiggy MCP
</p>

<p align="center">
  <a href="https://swiggysmartmatch.vercel.app/"><strong>🚀 Explore SmartMatch Live</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/Nikitaa104/Swiggy_SmartMatch"><strong>View Source Code</strong></a>
</p>

<p align="center">
  <img src="<img width="1426" height="731" alt="Screenshot 2026-12-22 124652" src="https://github.com/user-attachments/assets/13364470-48ce-49af-8ba7-6d8e6d5d5fe3" /> 
  alt="More than delivery. Smarter campus habits. Built for OIST Campus" width="100%" />
</p>

## Overview

SmartMatch is a campus-focused group food-ordering experience designed to make ordering with friends easier, smarter and more convenient.

Instead of spending 20 minutes in a group chat deciding what to eat, SmartMatch helps students discover compatible food groups based on restaurant preferences, budgets, delivery locations and ordering time.

When a group doesn't come together, SmartMatch doesn't leave users stranded. It helps them discover alternatives and find another way to complete their order.

### The Problem

College students frequently order food together, but coordinating a group order isn't always easy.

- Everyone wants something different.
- Budgets don't always match.
- Friends take too long to decide.
- Delivery charges can make smaller orders expensive.
- Group chats turn into endless discussions.
- Sometimes, the entire order gets abandoned.

**The result?** Lost orders, frustrated students and missed opportunities for restaurants and food-delivery platforms.

### Introducing SmartMatch

SmartMatch turns fragmented food-ordering decisions into a coordinated campus experience.

Rather than simply creating another group-ordering interface, it focuses on **intelligent compatibility matching and recovering unsuccessful group-order attempts.**

## Screenshots

### Landing page
![SmartMatch landing page](docs/screenshots/landing.png)

### Group confirmation, individual cart and savings
![Confirmed group with individual cart and group savings](docs/screenshots/group-confirmed.png)

### Smart Group Rescue
![Smart Group Rescue backup options](docs/screenshots/group-rescue.png)

## Key Features

### What makes SmartMatch different?

| Feature | What it does |
| --- | --- |
| 🧠 Smart Compatibility Matching | Matches students based on restaurant preferences, budget, location and ordering time. |
| 👥 Campus Food Squads | Helps students discover and join compatible group orders. |
| ⏳ Smart Group Formation | Uses a countdown and participant threshold to coordinate group formation. |
| 🛒 Individual Carts | Every participant maintains control over their own food selections. |
| 🛟 Smart Group Rescue | Helps users recover when their preferred group doesn't fill up. |
| 🍕 Smart Restaurant Alternatives | Suggests compatible restaurant alternatives when the original choice doesn't attract enough participants. |
| 🔐 Individual Checkout | Each participant reviews and confirms their own order. |

### How It Works

Four steps. Zero food drama.

**01 — Pick Your Vibe**

Choose your restaurant, budget, food preferences and ordering requirements.

**02 — Find Your Squad**

SmartMatch identifies compatible students and helps you discover suitable groups.

**03 — Build Your Cart**

Everyone gets their own individual cart. No mixing up orders or losing control of what you're buying.

**04 — Get That Food!**

Review your order, confirm checkout and enjoy your food.

### What if your group doesn't form?

That's where Smart Group Rescue comes in.

Instead of ending the journey with a disappointing "No groups found" message, SmartMatch can guide users towards alternative restaurants, compatible groups or individual ordering.

**An unsuccessful match shouldn't mean a lost food order.**

### The SmartMatch Advantage

Traditional group ordering focuses on collecting multiple orders.

SmartMatch focuses on finding the right people to order together.

Our matching approach considers:

| Factor | Question |
| --- | --- |
| **Restaurant compatibility** | Are students interested in the same restaurant? |
| **Budget compatibility** | Are their spending preferences reasonably aligned? |
| **Location compatibility** | Can their delivery requirements be accommodated? |
| **Time compatibility** | Are they planning to order within a compatible time window? |
| **Group capacity** | Is there enough participation to make the group viable? |

The objective is to create meaningful matches rather than simply putting random students together.

### Built Around User Control

Group ordering should never mean giving up control over your purchase.

SmartMatch follows a few important principles:

- Joining a group does not automatically place an order.
- Every participant maintains an individual cart.
- Every participant reviews their order before checkout.
- Payment responsibility remains individual.
- Users should have a clear fallback when matching fails.

Convenience should never come at the cost of user control.

## Tech Stack & Architecture

SmartMatch is built around a full-stack architecture designed for real-time interactions, persistent data and intelligent matching.

### Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, Vite, TypeScript |
| Styling | Tailwind CSS |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL, Prisma ORM |
| Geospatial capabilities | PostGIS |
| Real-time communication | Socket.IO |
| Background processing | Redis, BullMQ |
| Authentication | JWT-based authentication |
| Food platform integration | Swiggy MCP |
| Deployment | Vercel, Render |

### Architecture

```text
                 STUDENT
                    |
                    v
           React + TypeScript
                    |
                    v
             Express API
                    |
          +---------+---------+
          |         |         |
          v         v         v
       Matching   Swiggy    Authentication
       Engine      MCP          |
          |         |           |
          +---------+-----------+
                    |
                    v
                PostgreSQL
                 + PostGIS
                    |
                    v
             Redis + BullMQ
                    |
                    v
            Background Workers
                    |
                    v
           Socket.IO Updates
                    |
                    v
               STUDENT UI
```

## Business Opportunity

SmartMatch is designed to explore how campus communities can create additional value across the food-delivery ecosystem.

Potential business outcomes include:

- **Higher order completion:** Recover orders that might otherwise be abandoned.
- **Increased ordering frequency:** Make group ordering a convenient recurring habit.
- **Better restaurant discovery:** Introduce students to compatible restaurants and food options.
- **Improved retention:** Build recurring food-ordering communities around campuses.
- **Coordinated demand:** Explore opportunities to aggregate compatible campus orders.

These are business hypotheses to validate through campus research and pilot experiments.

## Local Setup & Running Instructions

Want to explore the project locally?

### Prerequisites

- Node.js
- npm
- Docker Desktop
- PostgreSQL with PostGIS
- Redis

### 1. Clone the repository

```bash
git clone https://github.com/Nikitaa104/Swiggy_SmartMatch.git

cd Swiggy_SmartMatch
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root and configure the required variables.

```env
DATABASE_URL=
REDIS_URL=

JWT_SECRET=
SWIGGY_TOKEN_ENCRYPTION_KEY=

SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASS=
SMTP_FROM=

CLIENT_URL=
```

Configure the remaining integration-specific variables according to the project's environment configuration.

**Important:** Never commit your `.env` file, credentials, API keys or authentication tokens.

### 4. Start infrastructure services

```bash
docker compose up -d
```

### 5. Generate Prisma Client

```bash
npm run prisma:generate
```

Apply the project's database migrations after configuring PostgreSQL and PostGIS:

```bash
npm run prisma:migrate
```

### 6. Start the application

```bash
npm run dev
```

The development setup runs the frontend, backend and background worker.

## What's Next?

SmartMatch is an evolving product prototype. The next milestones focus on:

- Validating the matching experience with actual campus users.
- Improving compatibility and group formation logic.
- Testing real Swiggy MCP integration.
- Improving restaurant alternative recommendations.
- Measuring group completion and order recovery.
- Preparing for a controlled campus pilot.

## Built For

**Food for Thought Challenge 2.0 — Swiggy**

A product idea built around a simple question:

*What if finding people to order food with was as easy as finding the food itself?*

---

<p align="center">
  <strong>🍊 Swiggy SmartMatch</strong><br />
  Your cravings called. They want a squad.<br /><br />
  <a href="https://swiggysmartmatch.vercel.app/">Live Prototype</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/Nikitaa104/Swiggy_SmartMatch">GitHub Repository</a>
</p>
