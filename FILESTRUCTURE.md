nebula/
│
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   └── signup/page.tsx
│   │
│   ├── (main)/
│   │   ├── layout.tsx           ← Navbar + Footer wrapper
│   │   ├── page.tsx             ← Home landing page
│   │   ├── profession/
│   │   │   ├── page.tsx         ← All 27 domains overview
│   │   │   └── [domain]/
│   │   │       ├── page.tsx     ← Domain-specific projects
│   │   │       └── loading.tsx
│   │   ├── opinions/
│   │   │   └── page.tsx
│   │   ├── active-team/
│   │   │   ├── page.tsx         ← Teams overview grid
│   │   │   └── [workspaceId]/
│   │   │       └── page.tsx     ← Team workspace
│   │   └── profile/
│   │       └── [userId]/
│   │           ├── page.tsx
│   │           └── edit/page.tsx
│   │
│   ├── onboarding/page.tsx
│   │
│   └── api/
│       ├── webhooks/clerk/route.ts
│       ├── users/
│       │   ├── route.ts
│       │   ├── me/route.ts
│       │   └── [userId]/
│       │       ├── route.ts
│       │       ├── skills/route.ts
│       │       ├── tech-stack/route.ts
│       │       ├── experience/route.ts
│       │       ├── education/route.ts
│       │       ├── certificates/route.ts
│       │       ├── oss/route.ts
│       │       └── team-projects/route.ts
│       ├── projects/
│       │   ├── route.ts
│       │   ├── [projectId]/route.ts
│       │   └── like/route.ts
│       ├── collaboration/
│       │   ├── send/route.ts
│       │   ├── respond/route.ts
│       │   └── [requestId]/route.ts
│       ├── workspaces/
│       │   ├── route.ts
│       │   └── [workspaceId]/
│       │       ├── route.ts
│       │       ├── members/route.ts
│       │       ├── transfer/route.ts
│       │       └── complete/route.ts
│       ├── messages/
│       │   ├── send/route.ts
│       │   └── [workspaceId]/route.ts
│       ├── opinions/
│       │   ├── route.ts
│       │   ├── like/route.ts
│       │   ├── hashtags/route.ts
│       │   └── [opinionId]/
│       │       ├── route.ts
│       │       └── comments/route.ts
│       ├── notifications/
│       │   ├── route.ts
│       │   └── mark-read/route.ts
│       ├── reviews/
│       │   ├── route.ts
│       │   └── [reviewId]/route.ts
│       ├── search/route.ts
│       └── upload/route.ts
│
├── components/
│   ├── layout/
│   │   ├── Navbar.tsx
│   │   ├── Footer.tsx
│   │   ├── ProfessionDropdown.tsx
│   │   ├── NotificationPanel.tsx
│   │   └── MobileNav.tsx
│   ├── ui/
│   │   ├── ShinyButton.tsx
│   │   ├── ShinyCard.tsx
│   │   ├── ShinyInput.tsx
│   │   ├── Avatar.tsx
│   │   ├── Badge.tsx
│   │   ├── Pill.tsx
│   │   ├── Modal.tsx
│   │   ├── Skeleton.tsx
│   │   ├── Tooltip.tsx
│   │   └── SmokyBackground.tsx
│   ├── home/
│   │   ├── HeroSection.tsx
│   │   ├── StatsSection.tsx
│   │   ├── ProblemSection.tsx
│   │   ├── SolutionSection.tsx
│   │   ├── HowItWorks.tsx
│   │   ├── DomainsShowcase.tsx
│   │   ├── TestimonialsSection.tsx
│   │   ├── PricingSection.tsx
│   │   ├── FAQSection.tsx
│   │   └── FinalCTA.tsx
│   ├── profession/
│   │   ├── DomainHero.tsx
│   │   ├── FilterPillBar.tsx
│   │   ├── SearchBar.tsx
│   │   ├── ProjectGrid.tsx
│   │   ├── ProjectCard.tsx
│   │   ├── ProjectDetailView.tsx
│   │   ├── PeoplePanel.tsx
│   │   ├── PersonCard.tsx
│   │   ├── ShareProjectFAB.tsx
│   │   └── SubmitProjectModal.tsx
│   ├── profile/
│   │   ├── ProfileHeader.tsx
│   │   ├── AboutSection.tsx
│   │   ├── TechStackSection.tsx
│   │   ├── QualificationsSection.tsx
│   │   ├── ExperienceSection.tsx
│   │   ├── OpenSourceSection.tsx
│   │   ├── ProjectsSection.tsx
│   │   ├── CertificatesSection.tsx
│   │   ├── OpinionsPreview.tsx
│   │   ├── TeamProjectsSection.tsx
│   │   ├── ReviewsSection.tsx
│   │   ├── CollabCountBadge.tsx
│   │   └── TechEcosystemSidebar.tsx
│   ├── collaboration/
│   │   ├── CollaborationButton.tsx
│   │   ├── CollaborationModal.tsx
│   │   ├── WorkspaceSelector.tsx
│   │   ├── RequestDetailsForm.tsx
│   │   └── RejectionModal.tsx
│   ├── active-team/
│   │   ├── TeamOverviewGrid.tsx
│   │   ├── TeamCard.tsx
│   │   ├── WorkspaceHeader.tsx
│   │   ├── LeftPanel.tsx
│   │   ├── WorkspaceInfo.tsx
│   │   ├── MembersList.tsx
│   │   ├── MemberRow.tsx
│   │   ├── CommunicationCenter.tsx
│   │   ├── TeamChat.tsx
│   │   ├── MessageBubble.tsx
│   │   ├── MessageInput.tsx
│   │   ├── TypingIndicator.tsx
│   │   ├── RichLinkCard.tsx
│   │   ├── ThreadPanel.tsx
│   │   ├── SharedLinksPanel.tsx
│   │   ├── MeetingCard.tsx
│   │   ├── CreateWorkspaceModal.tsx
│   │   └── InviteMemberModal.tsx
│   ├── opinions/
│   │   ├── OpinionsFeed.tsx
│   │   ├── OpinionCard.tsx
│   │   ├── PostHeader.tsx
│   │   ├── PostBody.tsx
│   │   ├── PostImages.tsx
│   │   ├── PostLinks.tsx
│   │   ├── PostEngagement.tsx
│   │   ├── CommentSection.tsx
│   │   ├── CommentCard.tsx
│   │   ├── CreateOpinionModal.tsx
│   │   ├── LeftFilterPanel.tsx
│   │   └── RightTrendingPanel.tsx
│   ├── notifications/
│   │   ├── NotificationBell.tsx
│   │   ├── NotificationItem.tsx
│   │   └── CollabRequestNotif.tsx
│   └── empty-states/
│       ├── EmptyProfessionPage.tsx
│       ├── EmptyPeoplePanel.tsx
│       ├── EmptyActiveTeams.tsx
│       ├── EmptyWorkspaceChat.tsx
│       ├── EmptyOpinionsFeed.tsx
│       └── EmptyNotifications.tsx
│
├── lib/
│   ├── supabase/
│   │   ├── client.ts
│   │   ├── server.ts
│   │   └── middleware.ts
│   ├── clerk/
│   │   ├── auth.ts
│   │   └── webhook.ts
│   ├── encryption/
│   │   ├── crypto.ts
│   │   ├── keyDerive.ts
│   │   └── keyCache.ts
│   ├── realtime/
│   │   ├── useNotifications.ts
│   │   ├── useTeamChat.ts
│   │   ├── useProjectLikes.ts
│   │   ├── useTeamMembers.ts
│   │   └── useOpinionLikes.ts
│   ├── validations/
│   │   ├── user.schema.ts
│   │   ├── project.schema.ts
│   │   ├── collaboration.schema.ts
│   │   ├── workspace.schema.ts
│   │   ├── message.schema.ts
│   │   ├── opinion.schema.ts
│   │   └── review.schema.ts
│   ├── redis/
│   │   ├── client.ts
│   │   ├── rateLimit.ts
│   │   └── cache.ts
│   ├── uploadthing/
│   │   ├── core.ts
│   │   └── client.ts
│   └── utils/
│       ├── cn.ts
│       ├── formatDate.ts
│       ├── truncate.ts
│       ├── slugify.ts
│       └── domainHelpers.ts
│
├── store/
│   ├── useUserStore.ts
│   ├── useNotificationStore.ts
│   ├── useTeamStore.ts
│   ├── useUIStore.ts
│   └── useCollabStore.ts
│
├── hooks/
│   ├── useAuth.ts
│   ├── useProfile.ts
│   ├── useProjects.ts
│   ├── useCollaboration.ts
│   ├── useTeamWorkspace.ts
│   ├── useOpinions.ts
│   ├── useSearch.ts
│   ├── useDebounce.ts
│   └── useOptimisticLike.ts
│
├── types/
│   ├── user.types.ts
│   ├── project.types.ts
│   ├── workspace.types.ts
│   ├── collaboration.types.ts
│   ├── message.types.ts
│   ├── opinion.types.ts
│   ├── notification.types.ts
│   └── api.types.ts
│
├── constants/
│   ├── domains.ts
│   ├── routes.ts
│   └── config.ts
│
├── styles/
│   ├── globals.css
│   ├── shiny.css
│   ├── smoky.css
│   └── animations.css
│
├── public/
│   ├── fonts/MonaSans.woff2
│   └── images/hero-mockup.png
│
├── supabase/migrations/
│   ├── 001_extensions.sql
│   ├── 002_tables.sql
│   ├── 003_rls.sql
│   ├── 004_indexes.sql
│   ├── 005_triggers.sql
│   ├── 006_realtime.sql
│   └── 007_search.sql
│
├── middleware.ts
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
└── .env.local