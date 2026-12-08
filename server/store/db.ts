import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type {
  CreditTransaction,
  InterviewRecord,
  SafeUser,
  UserRecord,
} from '../types.ts';

interface DatabaseSchema {
  users: UserRecord[];
  interviews: InterviewRecord[];
  transactions: CreditTransaction[];
}

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', '.data')
  : path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'interviewiq.json');

function createInitialData(): DatabaseSchema {
  return {
    users: [],
    interviews: [],
    transactions: [],
  };
}

class JsonStore {
  private data: DatabaseSchema;

  constructor() {
    this.data = this.load();
  }

  private load(): DatabaseSchema {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
        return {
          users: Array.isArray(parsed.users) ? parsed.users : [],
          interviews: Array.isArray(parsed.interviews) ? parsed.interviews : [],
          transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
        };
      }
    } catch (error) {
      console.warn('[Store] Failed to load existing database file, starting fresh:', error);
    }
    return createInitialData();
  }

  private save(): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmpPath = `${DB_FILE}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), 'utf-8');
      fs.renameSync(tmpPath, DB_FILE);
    } catch (error) {
      console.error('[Store] Failed to persist database:', error);
    }
  }

  public generateId(): string {
    return crypto.randomBytes(12).toString('hex');
  }

  public toSafeUser(user: UserRecord): SafeUser {
    return {
      _id: user._id,
      name: user.name,
      email: user.email,
      provider: user.provider,
      credits: user.credits,
      plan: user.plan,
      createdAt: user.createdAt,
    };
  }

  public findUserById(id: string): UserRecord | undefined {
    return this.data.users.find((u) => u._id === id);
  }

  public findUserByEmail(email: string): UserRecord | undefined {
    const normalized = email.trim().toLowerCase();
    return this.data.users.find((u) => u.email.toLowerCase() === normalized);
  }

  public createUser(
    input: Omit<UserRecord, '_id' | 'createdAt'> & { _id?: string }
  ): UserRecord {
    const user: UserRecord = {
      ...input,
      email: input.email.trim().toLowerCase(),
      _id: input._id || this.generateId(),
      createdAt: new Date().toISOString(),
    };
    this.data.users.push(user);
    this.save();
    return user;
  }

  public async ensureUserFromClaims(claims: {
    userId: string;
    name?: string;
    email?: string;
    provider?: 'local' | 'google' | 'demo';
  }): Promise<UserRecord | undefined> {
    if (claims.userId === 'demo-user-alex-mercer' || claims.provider === 'demo') {
      return this.ensureDemoAccount();
    }
    const existing = this.findUserById(claims.userId);
    if (existing) return existing;

    if (claims.email && claims.name) {
      return this.createUser({
        _id: claims.userId,
        name: claims.name,
        email: claims.email,
        provider: claims.provider || 'local',
        credits: 100,
        plan: 'free',
      });
    }
    return undefined;
  }

  public updateUser(id: string, patch: Partial<UserRecord>): UserRecord | undefined {
    const idx = this.data.users.findIndex((u) => u._id === id);
    if (idx === -1) return undefined;
    this.data.users[idx] = { ...this.data.users[idx], ...patch };
    this.save();
    return this.data.users[idx];
  }

  public createInterview(
    input: Omit<InterviewRecord, '_id' | 'createdAt' | 'updatedAt'>
  ): InterviewRecord {
    const now = new Date().toISOString();
    const interview: InterviewRecord = {
      ...input,
      _id: this.generateId(),
      createdAt: now,
      updatedAt: now,
    };
    this.data.interviews.push(interview);
    this.save();
    return interview;
  }

  public findInterviewById(id: string): InterviewRecord | undefined {
    return this.data.interviews.find((i) => i._id === id);
  }

  public findInterviewsByUserId(userId: string): InterviewRecord[] {
    return this.data.interviews
      .filter((i) => i.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public updateInterview(
    id: string,
    patch: Partial<InterviewRecord>
  ): InterviewRecord | undefined {
    const idx = this.data.interviews.findIndex((i) => i._id === id);
    if (idx === -1) return undefined;
    this.data.interviews[idx] = {
      ...this.data.interviews[idx],
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.save();
    return this.data.interviews[idx];
  }

  public deleteInterview(id: string, userId: string): boolean {
    const idx = this.data.interviews.findIndex((i) => i._id === id && i.userId === userId);
    if (idx === -1) return false;
    this.data.interviews.splice(idx, 1);
    this.save();
    return true;
  }

  public createTransaction(
    input: Omit<CreditTransaction, '_id' | 'createdAt'>
  ): CreditTransaction {
    const tx: CreditTransaction = {
      ...input,
      _id: this.generateId(),
      createdAt: new Date().toISOString(),
    };
    this.data.transactions.push(tx);
    this.save();
    return tx;
  }

  public findTransactionsByUserId(userId: string): CreditTransaction[] {
    return this.data.transactions
      .filter((t) => t.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public async ensureDemoAccount(): Promise<UserRecord> {
    const demoId = 'demo-user-alex-mercer';
    const demoEmail = 'alex.mercer@interviewiq.demo';
    let user = this.findUserById(demoId) || this.findUserByEmail(demoEmail);
    if (!user) {
      const passwordHash = await bcrypt.hash('demo1234', 10);
      user = this.createUser({
        _id: demoId,
        name: 'Alex Mercer',
        email: demoEmail,
        passwordHash,
        provider: 'demo',
        credits: 150,
        plan: 'starter',
      });

      const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

      this.data.interviews.push(
        {
          _id: 'demo-interview-frontend-1',
          userId: user._id,
          role: 'Senior Frontend Engineer',
          experience: '4 years',
          mode: 'Technical',
          projects: ['Design System Architecture', 'Real-Time Analytics Dashboard'],
          skills: ['React', 'TypeScript', 'Next.js', 'Performance Optimization', 'GraphQL'],
          questions: [
            {
              question: 'How do you diagnose and resolve unnecessary re-renders in a large React application?',
              difficulty: 'easy',
              timeLimit: 60,
              focusArea: 'React Performance',
              answer: 'I start with React DevTools Profiler to identify which components are rendering and why. Then I look at unstable prop references, context value objects that recreate every render, and apply useMemo, useCallback, or state colocation before jumping to React.memo.',
              feedback: 'Clear, systematic profiling-first workflow with practical optimization priorities.',
              strength: 'Prioritizes measuring with Profiler and state colocation over premature memoization.',
              improvementTip: 'Mention virtualized lists or splitting context providers for high-frequency updates.',
              idealAnswerSummary: 'Profile first using React DevTools, colocate state, stabilize context values, and virtualize long lists.',
              score: 9,
              confidence: 9,
              communication: 9,
              correctness: 9,
              timeTaken: 42,
            },
            {
              question: 'Explain the trade-offs between server-side rendering, static generation, and client-side rendering.',
              difficulty: 'easy',
              timeLimit: 60,
              focusArea: 'Web Architecture',
              answer: 'SSR renders HTML per request which helps SEO and fresh data, SSG pre-builds at deploy time for speed, and CSR runs in the browser which fits authenticated dashboards where SEO is not critical.',
              feedback: 'Accurate distinction of rendering strategies and their practical trade-offs.',
              strength: 'Correctly matches each rendering model to SEO, freshness, and authentication needs.',
              improvementTip: 'Include hydration cost and caching strategies like stale-while-revalidate.',
              idealAnswerSummary: 'Compare TTFB, SEO, server load, data freshness, and hydration overhead across SSR, SSG, ISR, and CSR.',
              score: 8,
              confidence: 8,
              communication: 9,
              correctness: 8,
              timeTaken: 48,
            },
            {
              question: 'How would you architect a shared component library used by multiple product teams?',
              difficulty: 'medium',
              timeLimit: 90,
              focusArea: 'Design Systems',
              answer: 'I use semantic design tokens, accessible primitives with keyboard navigation, strict TypeScript prop APIs, Storybook documentation, and semantic versioning with automated visual regression tests.',
              feedback: 'Well-structured approach covering tokens, accessibility, API contracts, and release safety.',
              strength: 'Connects accessibility and semantic versioning directly to multi-team adoption.',
              improvementTip: 'Discuss deprecation policies and handling breaking changes smoothly.',
              idealAnswerSummary: 'Cover token architecture, WCAG compliance, composable APIs, visual regression CI, and migration guides.',
              score: 8,
              confidence: 8,
              communication: 8,
              correctness: 9,
              timeTaken: 65,
            },
            {
              question: 'Walk me through how you handle optimistic UI updates when a mutation might fail.',
              difficulty: 'medium',
              timeLimit: 90,
              focusArea: 'State & Networking',
              answer: 'I snapshot the previous cache state before applying the optimistic change, update the UI immediately, and on error roll back to the snapshot while surfacing a clear retry action to the user.',
              feedback: 'Strong grasp of rollback safety and user-facing error recovery.',
              strength: 'Includes snapshot rollback and explicit retry UX on failure.',
              improvementTip: 'Mention request deduplication or cancelling in-flight queries to avoid race conditions.',
              idealAnswerSummary: 'Cancel competing refetches, snapshot prior state, apply optimistic patch, roll back on error, and revalidate.',
              score: 8,
              confidence: 8,
              communication: 8,
              correctness: 8,
              timeTaken: 58,
            },
            {
              question: 'How would you design a collaborative real-time dashboard that handles 10,000 updates per minute without freezing the browser?',
              difficulty: 'hard',
              timeLimit: 120,
              focusArea: 'Scalability',
              answer: 'I would batch incoming WebSocket frames using requestAnimationFrame or a 100ms buffer, move heavy aggregation to a Web Worker, virtualize rows, and render high-frequency charts on Canvas instead of DOM SVG nodes.',
              feedback: 'Excellent architectural depth covering batching, workers, and rendering bottlenecks.',
              strength: 'Identifies DOM layout thrashing and moves both compute and rendering off the main path.',
              improvementTip: 'Add backpressure handling and graceful reconnect state synchronization.',
              idealAnswerSummary: 'Use frame batching, Web Workers for transforms, Canvas/WebGL rendering, virtualization, and backpressure controls.',
              score: 9,
              confidence: 9,
              communication: 8,
              correctness: 9,
              timeTaken: 89,
            },
          ],
          finalScore: 8.4,
          overallAdvice:
            'Strong architectural instincts and clear communication across React performance and frontend systems. To reach a 9+ bar on staff-level loops, consistently pair high-level patterns with failure recovery, race-condition handling, and measurable latency metrics.',
          status: 'completed',
          createdAt: twoDaysAgo,
          updatedAt: twoDaysAgo,
        },
        {
          _id: 'demo-interview-hr-2',
          userId: user._id,
          role: 'Full-Stack Product Engineer',
          experience: '3 years',
          mode: 'HR',
          projects: ['Customer Onboarding Revamp'],
          skills: ['Leadership', 'Cross-functional Communication', 'Product Thinking'],
          questions: [
            {
              question: 'Tell me about a time you disagreed with a product manager on technical scope. How did you resolve it?',
              difficulty: 'easy',
              timeLimit: 60,
              focusArea: 'Collaboration',
              answer: 'We had a tight launch deadline and PM wanted full custom filtering. I walked through the engineering cost, proposed shipping preset filters in week one and custom queries in week two, and backed it with usage analytics.',
              feedback: 'Pragmatic, data-informed collaboration focused on shared user outcomes.',
              strength: 'Avoided confrontation and offered a phased trade-off tied to user impact.',
              improvementTip: 'Quantify the post-launch adoption result to close the STAR loop.',
              idealAnswerSummary: 'Use STAR: frame the shared goal, present trade-offs objectively, propose a phased milestone, and share the outcome.',
              score: 8,
              confidence: 8,
              communication: 9,
              correctness: 8,
              timeTaken: 45,
            },
            {
              question: 'Describe a production incident you owned and what changed afterward.',
              difficulty: 'easy',
              timeLimit: 60,
              focusArea: 'Ownership',
              answer: 'A migration locked a hot table during peak traffic. I rolled back the release in five minutes, communicated in the incident channel, and later added automated lock-timeout checks in CI.',
              feedback: 'Decisive incident mitigation paired with a lasting systemic safeguard.',
              strength: 'Fast rollback and blameless post-mortem automation.',
              improvementTip: 'Mention how you communicated status updates to affected stakeholders.',
              idealAnswerSummary: 'Highlight rapid mitigation, transparent communication, root cause analysis, and preventative automation.',
              score: 8,
              confidence: 8,
              communication: 8,
              correctness: 8,
              timeTaken: 49,
            },
            {
              question: 'How do you prioritize competing requests when multiple stakeholders mark their tasks urgent?',
              difficulty: 'medium',
              timeLimit: 90,
              focusArea: 'Prioritization',
              answer: 'I align with stakeholders on explicit impact criteria like revenue risk, customer blockers, and dependencies, then document trade-offs transparently so everyone sees what moves and why.',
              feedback: 'Clear framework-driven prioritization and transparent expectation setting.',
              strength: 'Replaces ad-hoc urgency with shared impact criteria.',
              improvementTip: 'Give a concrete example of saying no or deferring a request.',
              idealAnswerSummary: 'Use measurable impact criteria, align early with decision-makers, and communicate clear timelines.',
              score: 7,
              confidence: 8,
              communication: 8,
              correctness: 7,
              timeTaken: 61,
            },
          ],
          finalScore: 7.7,
          overallAdvice:
            'Your behavioral answers demonstrate strong ownership and calm collaboration. Strengthening each story with explicit before-and-after metrics will make your impact unmistakable.',
          status: 'completed',
          createdAt: yesterday,
          updatedAt: yesterday,
        }
      );

      this.data.transactions.push({
        _id: this.generateId(),
        userId: user._id,
        planId: 'starter',
        planName: 'Starter Welcome Credits',
        creditsAdded: 150,
        amountLabel: 'Free',
        status: 'completed',
        createdAt: twoDaysAgo,
      });

      this.save();
    }
    return user;
  }
}

export const db = new JsonStore();
