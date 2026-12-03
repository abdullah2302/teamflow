/* eslint-disable no-console */
import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../generated/prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString)
  throw new Error("DATABASE_URL is not set. Copy .env.example to .env");

// Optional: SEED_OWNER_EMAIL=you@example.com makes you the Owner of all demo teams.
// Sign up with that email (and confirm it) and the teams appear in your account.
const ownerEmail = process.env.SEED_OWNER_EMAIL?.trim().toLowerCase();

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

type Status = "TODO" | "IN_PROGRESS" | "REVIEW" | "DONE";
type Priority = "LOW" | "MEDIUM" | "HIGH";
type TaskSeed = [
  title: string,
  status: Status,
  priority: Priority,
  assignee: number,
  dueInDays: number,
];

interface ProjectSeed {
  slug: string;
  name: string;
  description: string;
  status: "PLANNING" | "ACTIVE" | "DONE";
  isPublic: boolean;
  owner: number;
  dueInDays: number;
  tasks: TaskSeed[];
}

interface WorkspaceSeed {
  slug: string;
  name: string;
  plan: "STARTER" | "TEAM" | "BUSINESS";
  members: [name: string, email: string, role: "OWNER" | "ADMIN" | "MEMBER"][];
  projects: ProjectSeed[];
}

const workspaces: WorkspaceSeed[] = [
  {
    slug: "acme",
    name: "Acme Studio",
    plan: "TEAM",
    members: [
      ["Sana Khan", "sana@acme.example", "OWNER"],
      ["Omar Ali", "omar@acme.example", "ADMIN"],
      ["Ayesha Noor", "ayesha@acme.example", "MEMBER"],
      ["Bilal Ahmed", "bilal@acme.example", "MEMBER"],
      ["Zara Malik", "zara@acme.example", "MEMBER"],
    ],
    projects: [
      {
        slug: "website-relaunch",
        name: "Website relaunch",
        status: "ACTIVE",
        isPublic: true,
        owner: 0,
        dueInDays: 20,
        description:
          "A faster, clearer marketing site with new pricing and case studies.",
        tasks: [
          ["Audit current site content", "DONE", "MEDIUM", 2, -14],
          ["Design the new homepage", "DONE", "HIGH", 2, -5],
          ["Build the pricing page", "IN_PROGRESS", "HIGH", 1, 6],
          ["Write the launch announcement", "REVIEW", "MEDIUM", 0, 9],
          ["Set up redirects and analytics", "TODO", "LOW", 3, 15],
        ],
      },
      {
        slug: "mobile-onboarding",
        name: "Mobile onboarding",
        status: "PLANNING",
        isPublic: false,
        owner: 1,
        dueInDays: 60,
        description: "Shorten the first-run experience in the mobile app.",
        tasks: [
          ["Map the current signup flow", "DONE", "MEDIUM", 4, -3],
          ["Interview five new users", "IN_PROGRESS", "HIGH", 2, 4],
          ["Draft onboarding wireframes", "TODO", "MEDIUM", 4, 12],
          ["Define success metrics", "TODO", "LOW", 1, 18],
          ["Estimate engineering effort", "TODO", "MEDIUM", 3, 25],
        ],
      },
      {
        slug: "brand-refresh",
        name: "Brand refresh",
        status: "DONE",
        isPublic: true,
        owner: 2,
        dueInDays: -27,
        description: "New logo, colour palette and typography across all touchpoints.",
        tasks: [
          ["Collect brand inspiration", "DONE", "LOW", 2, -60],
          ["Present three logo directions", "DONE", "HIGH", 2, -48],
          ["Finalise colour palette", "DONE", "MEDIUM", 4, -40],
          ["Update social media profiles", "DONE", "LOW", 3, -32],
          ["Publish the brand guidelines", "DONE", "MEDIUM", 0, -27],
        ],
      },
      {
        slug: "billing-revamp",
        name: "Billing revamp",
        status: "ACTIVE",
        isPublic: false,
        owner: 1,
        dueInDays: 35,
        description: "Move invoices and subscriptions to the new payment provider.",
        tasks: [
          ["Compare payment providers", "DONE", "HIGH", 1, -20],
          ["Migrate customer records", "IN_PROGRESS", "HIGH", 3, 10],
          ["Build the invoice template", "IN_PROGRESS", "MEDIUM", 4, 8],
          ["Test failed-payment emails", "TODO", "MEDIUM", 3, 20],
          ["Write the support playbook", "TODO", "LOW", 0, 28],
        ],
      },
    ],
  },
  {
    slug: "globex",
    name: "Globex Labs",
    plan: "BUSINESS",
    members: [
      ["Hamza Raza", "hamza@globex.example", "OWNER"],
      ["Mina Shah", "mina@globex.example", "ADMIN"],
      ["Daniyal Iqbal", "daniyal@globex.example", "MEMBER"],
      ["Hira Tariq", "hira@globex.example", "MEMBER"],
    ],
    projects: [
      {
        slug: "data-pipeline",
        name: "Data pipeline",
        status: "ACTIVE",
        isPublic: false,
        owner: 0,
        dueInDays: 32,
        description: "Nightly ingestion of partner data into the warehouse.",
        tasks: [
          ["Define the event schema", "DONE", "HIGH", 2, -25],
          ["Build the ingestion job", "IN_PROGRESS", "HIGH", 2, 7],
          ["Add retry and alerting", "REVIEW", "MEDIUM", 3, 11],
          ["Backfill 12 months of history", "TODO", "MEDIUM", 1, 21],
          ["Document the runbook", "TODO", "LOW", 3, 30],
        ],
      },
      {
        slug: "customer-portal",
        name: "Customer portal",
        status: "PLANNING",
        isPublic: true,
        owner: 1,
        dueInDays: 76,
        description: "A self-service portal for invoices, usage and support requests.",
        tasks: [
          ["Gather portal requirements", "DONE", "HIGH", 1, -6],
          ["Sketch the navigation", "IN_PROGRESS", "MEDIUM", 3, 5],
          ["Choose the authentication approach", "TODO", "HIGH", 0, 14],
          ["Plan the invoice download feature", "TODO", "MEDIUM", 2, 26],
          ["Run a prototype test with three customers", "TODO", "LOW", 1, 40],
        ],
      },
      {
        slug: "analytics-dashboard",
        name: "Analytics dashboard",
        status: "ACTIVE",
        isPublic: true,
        owner: 3,
        dueInDays: 45,
        description: "Live charts for usage, retention and revenue.",
        tasks: [
          ["Pick the charting library", "DONE", "LOW", 2, -18],
          ["Build the usage chart", "DONE", "MEDIUM", 2, -4],
          ["Build the retention cohort table", "IN_PROGRESS", "HIGH", 3, 9],
          ["Add CSV export", "REVIEW", "LOW", 1, 12],
          ["Speed up the revenue query", "TODO", "HIGH", 0, 22],
        ],
      },
    ],
  },
  {
    slug: "initech",
    name: "Initech",
    plan: "STARTER",
    members: [
      ["Usman Farooq", "usman@initech.example", "OWNER"],
      ["Laiba Siddiqui", "laiba@initech.example", "MEMBER"],
      ["Talha Mahmood", "talha@initech.example", "MEMBER"],
    ],
    projects: [
      {
        slug: "internal-wiki",
        name: "Internal wiki",
        status: "ACTIVE",
        isPublic: true,
        owner: 0,
        dueInDays: 14,
        description: "One searchable place for processes, policies and how-tos.",
        tasks: [
          ["Choose the wiki tool", "DONE", "MEDIUM", 1, -21],
          ["Import the HR policies", "DONE", "LOW", 2, -9],
          ["Write the onboarding guide", "IN_PROGRESS", "HIGH", 1, 5],
          ["Set up page permissions", "REVIEW", "MEDIUM", 0, 7],
          ["Announce the wiki to the team", "TODO", "LOW", 0, 13],
        ],
      },
      {
        slug: "hiring-tracker",
        name: "Hiring tracker",
        status: "PLANNING",
        isPublic: false,
        owner: 0,
        dueInDays: 50,
        description: "Track candidates from application to offer.",
        tasks: [
          ["List the open roles", "DONE", "MEDIUM", 0, -4],
          ["Create the interview scorecard", "IN_PROGRESS", "MEDIUM", 2, 6],
          ["Draft job descriptions", "TODO", "HIGH", 1, 10],
          ["Pick a careers page layout", "TODO", "LOW", 2, 24],
          ["Agree the offer approval steps", "TODO", "MEDIUM", 0, 33],
        ],
      },
      {
        slug: "support-desk",
        name: "Support desk",
        status: "DONE",
        isPublic: false,
        owner: 1,
        dueInDays: -12,
        description: "A shared inbox and macros for customer support.",
        tasks: [
          ["Connect the shared inbox", "DONE", "HIGH", 1, -40],
          ["Write ten reply macros", "DONE", "MEDIUM", 2, -30],
          ["Set response-time targets", "DONE", "LOW", 1, -22],
          ["Train the team", "DONE", "MEDIUM", 0, -16],
          ["Review the first month of tickets", "DONE", "LOW", 1, -12],
        ],
      },
    ],
  },
];

const DAY = 24 * 60 * 60 * 1000;
const inDays = (n: number) => new Date(Date.now() + n * DAY);

async function main() {
  // Start from a clean slate so the seed can be run any number of times.
  await prisma.activityLog.deleteMany();
  await prisma.task.deleteMany();
  await prisma.project.deleteMany();
  await prisma.member.deleteMany();
  await prisma.workspace.deleteMany();

  let taskIndex = 0;
  const counts = { workspaces: 0, members: 0, projects: 0, tasks: 0 };

  for (const w of workspaces) {
    const workspace = await prisma.workspace.create({
      data: { slug: w.slug, name: w.name, plan: w.plan },
    });
    counts.workspaces++;

    const members: Awaited<ReturnType<typeof prisma.member.create>>[] = [];
    for (const [name, memberEmail, role] of w.members) {
      const email = role === "OWNER" && ownerEmail ? ownerEmail : memberEmail;
      members.push(
        await prisma.member.create({
          data: { workspaceId: workspace.id, name, email, role },
        }),
      );
      counts.members++;
    }

    for (const p of w.projects) {
      const owner = members[p.owner];
      if (!owner) throw new Error(`Bad owner index in ${p.slug}`);

      const columnsByStatus: Record<string, number> = {};
      await prisma.project.create({
        data: {
          workspaceId: workspace.id,
          ownerId: owner.id,
          slug: p.slug,
          name: p.name,
          description: p.description,
          status: p.status,
          isPublic: p.isPublic,
          dueDate: inDays(p.dueInDays),
          tasks: {
            create: p.tasks.map(([title, status, priority, assignee, dueInDays]) => {
              taskIndex++;
              const column = columnsByStatus[status] ?? 0;
              columnsByStatus[status] = column + 1;
              return {
                title,
                status,
                priority,
                assigneeId: members[assignee]?.id ?? null,
                dueDate: inDays(dueInDays),
                // Keep the seed order stable inside each column for drag and drop.
                position: column,
                // Spread updatedAt over the last few days so the activity feed looks real.
                updatedAt: new Date(Date.now() - (12 + taskIndex * 97) * 60 * 1000),
              };
            }),
          },
        },
      });
      counts.projects++;
      counts.tasks += p.tasks.length;
    }
  }

  const total = counts.workspaces + counts.members + counts.projects + counts.tasks;
  console.log(
    `Seeded ${counts.workspaces} workspaces, ${counts.members} members, ${counts.projects} projects, ${counts.tasks} tasks (${total} rows).`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
