<div align="center">
  <img src="public/banner_collaboration.png" alt="DEVOCEAN Banner" width="100%" />
  
  <h1>DEVOCEAN</h1>
  <p><strong>A Next-Generation Tech Collaboration & Hiring Platform</strong></p>

  <p>
    <a href="#features">Features</a> •
    <a href="#tech-stack">Tech Stack</a> •
    <a href="#getting-started">Getting Started</a> •
    <a href="#database--security">Database</a> •
    <a href="#contributing">Contributing</a>
  </p>
</div>

<br/>

## 🌊 About DEVOCEAN

DEVOCEAN is a premium, full-stack platform designed to bridge the gap between talented developers and forward-thinking clients. It acts as an elite hub for technical collaboration, project hiring, real-time communication, and open-source synergy. 

Built with scalability, security, and exceptional user experience in mind, DEVOCEAN allows users to create stunning profiles, seamlessly form collaborative workspaces, propose projects, and hire top-tier talent.

## ✨ Core Features

- **Dynamic Developer & Client Profiles:** Rich, highly customizable profiles with verified badges, real-time activity status, GitHub statistics integrations, and peer reviews.
- **Expertise Hub & Project Hiring:** A marketplace for clients to post hiring needs and developers to submit proposals with defined budgets and skills.
- **Collaborative Workspaces:** Shared environments for teams to manage tasks, review code (PR integrations), and finalize legal documents securely.
- **Real-Time Communication:** Instant direct messaging and workspace thread discussions using Supabase Realtime and web sockets.
- **Secure Authentication & Roles:** Role-based access control (RBAC) managed by Clerk, ensuring tight security for Admins, Clients, and Developers.
- **Global Feed & Opinions:** A social feed for developers to share technical opinions, architecture insights, and start community polls.
- **Monetization & Tiers:** Integrated Razorpay billing for Developer Pro subscriptions and premium workspace upgrades.
- **Advanced Security & RLS:** End-to-end Row Level Security (RLS) on PostgreSQL, guaranteeing data privacy and preventing unauthorized data access.

## 🛠 Tech Stack

DEVOCEAN is built using a modern, edge-ready architecture:

- **Frontend:** Next.js 14 (App Router), React, TypeScript, Tailwind CSS, Framer Motion
- **Backend & API:** Next.js Route Handlers, Node.js
- **Database:** PostgreSQL (hosted on Supabase)
- **Authentication:** Clerk
- **Storage:** UploadThing & Supabase Storage
- **Caching & Rate Limiting:** Redis (Upstash)
- **Payments:** Razorpay
- **Emails:** Resend
- **Monitoring & Analytics:** Sentry, PostHog, Vercel Analytics

## 🚀 Getting Started

Follow these steps to set up the project locally on your machine.

### Prerequisites

- Node.js (v18 or higher)
- npm or pnpm
- A Supabase account (for the database)
- A Clerk account (for authentication)

### 1. Clone the repository

```bash
git clone https://github.com/jai2004ram/DEVOCEAN---A-TECH-COLLABORATION-PLATFORM-.git
cd DEVOCEAN---A-TECH-COLLABORATION-PLATFORM-
```

### 2. Install Dependencies

```bash
npm install
# or
pnpm install
```

### 3. Environment Variables

Create a `.env.local` file in the root of the project. Do **NOT** commit this file.
Use the provided `.env.example` as a template:

```bash
cp .env.example .env.local
```
Fill in the necessary API keys from Clerk, Supabase, UploadThing, and your other services.

### 4. Database Setup

DEVOCEAN uses Supabase. To set up your database schema, tables, and Row Level Security (RLS) policies, you need to run the migration files located in the `supabase/migrations/` folder.

If you have the Supabase CLI installed:
```bash
supabase link --project-ref your-project-ref
supabase db push
```
*(This will apply the core schema and the security hardening migrations automatically).*

### 5. Run the Development Server

```bash
npm run dev
# or
pnpm dev
```
Open [http://localhost:3000](http://localhost:3000) with your browser to see the platform locally.

## 🔒 Database & Security

DEVOCEAN takes data security seriously. All database interactions are protected by **Row Level Security (RLS)** in PostgreSQL.
- **Security Definer Functions:** Optimized for caching and preventing expensive sequential scans.
- **Indexed Lookups:** Auth queries are backed by composite indexes ensuring high-performance reads under load.
- If you introduce new tables, ensure you write a corresponding RLS policy in a new migration file.

## 🤝 Contributing

Contributions, issues, and feature requests are welcome! 

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

Please ensure your code follows the existing style guidelines and passes all linting checks.

## 📄 License

Distributed under the MIT License. See `LICENSE` for more information.

---
<div align="center">
  <sub>Built with passion for the developer community.</sub>
</div>
