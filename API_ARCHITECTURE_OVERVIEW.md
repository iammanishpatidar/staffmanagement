# API Architecture Overview

## Visual System Architecture & Data Flow

---

## 🏗️ System Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         CLIENT APPLICATIONS                          │
├─────────────────────────────────────────────────────────────────────┤
│  Web App (Next.js)  │  Mobile App  │  Admin Portal  │  Public API   │
└──────────┬──────────┴──────────────┴───────────────┴───────────────┘
           │                     ▲                           ▲
           │ HTTP/REST          │ WebSocket                 │ REST
           ▼                     │                           │
┌─────────────────────────────────────────────────────────────────────┐
│                         API GATEWAY / LOAD BALANCER                  │
│                   Rate Limiting, Auth, CORS, Logging                 │
└──────────┬────────────────────────────────────────────────────────┬─┘
           │                                                         │
           ▼                                                         ▼
┌──────────────────────────────────────┐    ┌────────────────────────┐
│        NESTJS API SERVERS            │    │    WEBSOCKET SERVER    │
│    (Horizontal Scaling - N nodes)    │    │   (Real-time Events)   │
└──────────┬───────────────────────────┘    └────────────────────────┘
           │
    ┌──────┴──────┐
    │             │
    ▼             ▼
┌─────────┐   ┌─────────────────────────────────────┐
│  Redis  │   │         MICROSERVICES               │
│  Cache  │   ├─────────────────────────────────────┤
│  Queue  │   │ • Code Execution Service            │
└─────────┘   │ • AI Evaluation Service             │
              │ • Video Proctoring Service          │
              │ • Email/Notification Service         │
              │ • Report Generation Service         │
              └─────────────────────────────────────┘
                           │
                           ▼
              ┌─────────────────────────┐
              │   PostgreSQL Database    │
              │   (Primary + Replicas)   │
              └─────────────────────────┘
```

---

## 📦 Module Organization

```
/apps/backend/src
├── /modules
│   ├── /assessment          ← Assessment CRUD, Publishing
│   │   ├── assessment.controller.ts
│   │   ├── assessment.service.ts
│   │   ├── assessment.module.ts
│   │   └── /dto
│   │       ├── create-assessment.dto.ts
│   │       ├── update-assessment.dto.ts
│   │       └── assessment-response.dto.ts
│   │
│   ├── /question           ← Question CRUD (✅ Done)
│   │   ├── question.controller.ts
│   │   ├── question.service.ts
│   │   ├── question.module.ts
│   │   └── /dto
│   │       ├── create-question.dto.ts
│   │       ├── update-question.dto.ts
│   │       └── question-response.dto.ts
│   │
│   ├── /attempt            ← Student Attempts
│   │   ├── attempt.controller.ts
│   │   ├── attempt.service.ts
│   │   ├── attempt.module.ts
│   │   └── /dto
│   │       ├── start-attempt.dto.ts
│   │       ├── submit-answer.dto.ts
│   │       └── attempt-response.dto.ts
│   │
│   ├── /grading            ← Auto & Manual Grading
│   │   ├── grading.controller.ts
│   │   ├── grading.service.ts
│   │   ├── grading.module.ts
│   │   └── /services
│   │       ├── mcq-grading.service.ts
│   │       ├── code-grading.service.ts
│   │       └── manual-evaluation.service.ts
│   │
│   ├── /analytics          ← Analytics & Reporting
│   │   ├── analytics.controller.ts
│   │   ├── analytics.service.ts
│   │   ├── analytics.module.ts
│   │   └── /services
│   │       ├── student-analytics.service.ts
│   │       ├── assessment-analytics.service.ts
│   │       └── organization-analytics.service.ts
│   │
│   ├── /ai                 ← AI Features
│   │   ├── ai.controller.ts
│   │   ├── ai.service.ts
│   │   ├── ai.module.ts
│   │   └── /services
│   │       ├── question-generation.service.ts
│   │       ├── ai-evaluation.service.ts
│   │       └── recommendation.service.ts
│   │
│   ├── /invitation         ← Student Invitations
│   │   ├── invitation.controller.ts
│   │   ├── invitation.service.ts
│   │   └── invitation.module.ts
│   │
│   ├── /proctoring         ← Proctoring Features
│   │   ├── proctoring.controller.ts
│   │   ├── proctoring.service.ts
│   │   ├── proctoring.gateway.ts (WebSocket)
│   │   └── proctoring.module.ts
│   │
│   ├── /notification       ← Notifications
│   │   ├── notification.controller.ts
│   │   ├── notification.service.ts
│   │   ├── notification.gateway.ts (WebSocket)
│   │   └── notification.module.ts
│   │
│   ├── /search             ← Search & Discovery
│   │   ├── search.controller.ts
│   │   ├── search.service.ts
│   │   └── search.module.ts
│   │
│   ├── /collaboration      ← Sharing & Templates
│   │   ├── collaboration.controller.ts
│   │   ├── collaboration.service.ts
│   │   └── collaboration.module.ts
│   │
│   └── /audit              ← Audit Logs & Compliance
│       ├── audit.controller.ts
│       ├── audit.service.ts
│       └── audit.module.ts
│
├── /common
│   ├── /guards             ← Auth Guards
│   ├── /decorators         ← Custom Decorators
│   ├── /interceptors       ← Logging, Transform
│   ├── /filters            ← Exception Filters
│   └── /dto                ← Common DTOs
│
└── app.module.ts
```

---

## 🔄 Data Flow Diagrams

### 1. Student Taking Assessment Flow

```
[Student] → Start Assessment
    │
    ├─→ GET /api/v1/assessments/:id/eligibility
    │   ├─ Check: Max attempts not exceeded
    │   ├─ Check: Assessment is published & active
    │   ├─ Check: Within scheduled time
    │   └─ Return: { canTake: true/false, reason }
    │
    ├─→ POST /api/v1/assessments/:id/start
    │   ├─ Create: AssessmentAttempt record
    │   ├─ Set: status = 'in_progress', startedAt = now()
    │   ├─ Fetch: Questions (randomized if configured)
    │   └─ Return: { attemptId, questions, timeLimit }
    │
    ├─→ [While taking assessment]
    │   ├─ POST /api/v1/attempts/:attemptId/answers (every 30s)
    │   │   ├─ Save: Answer data to answers JSONB
    │   │   ├─ Track: Time spent per question
    │   │   └─ Return: { saved: true }
    │   │
    │   ├─ GET /api/v1/attempts/:attemptId/time-remaining
    │   │   ├─ Calculate: Remaining time
    │   │   └─ Return: { remainingSeconds }
    │   │
    │   └─ WS /ws/attempts/:attemptId
    │       ├─ Send: time_warning event at 5 min
    │       └─ Send: auto_submit event at 0 min
    │
    └─→ POST /api/v1/attempts/:attemptId/submit
        ├─ Set: status = 'submitted', submittedAt = now()
        ├─ Calculate: timeSpentSeconds
        ├─ Trigger: Auto-grading if MCQ
        ├─ Trigger: AI evaluation if configured
        └─ Return: { score, isPassed } or { pending_evaluation }
```

### 2. Auto-Grading Flow (MCQ)

```
[Attempt Submitted] → POST /api/v1/attempts/:attemptId/auto-grade
    │
    ├─→ Fetch: Attempt with answers
    ├─→ Fetch: Assessment with questions
    │
    ├─→ For each MCQ question:
    │   ├─ Compare: Student answer vs correct answers
    │   ├─ Calculate: Points earned
    │   ├─ Support: Partial credit if configured
    │   └─ Store: Score per question
    │
    ├─→ Calculate: Total score (sum of all question scores)
    ├─→ Calculate: Percentage score
    ├─→ Check: isPassed (score >= passingScore)
    │
    ├─→ Update: AssessmentAttempt
    │   ├─ score = totalScore
    │   ├─ isPassed = true/false
    │   └─ status = 'completed'
    │
    ├─→ Update/Create: AssessmentAnalytics
    │   ├─ totalAttempts++
    │   ├─ Update: bestScore, averageScore
    │   ├─ Update: skillBreakdown
    │   └─ Update: improvementTrend
    │
    └─→ Send: Notification to student
        └─ Return: { score, isPassed, feedback }
```

### 3. Manual Evaluation Flow (Essays/Code)

```
[Teacher] → Review Submissions
    │
    ├─→ GET /api/v1/attempts/pending-evaluation
    │   ├─ Filter: status = 'submitted', evaluatedAt IS NULL
    │   ├─ Filter: By assessment, question type
    │   └─ Return: List of pending attempts
    │
    ├─→ GET /api/v1/attempts/:attemptId/evaluate
    │   ├─ Fetch: Complete attempt with all answers
    │   ├─ Fetch: Question details (rubrics, expected answers)
    │   └─ Return: Attempt data for grading
    │
    └─→ POST /api/v1/attempts/:attemptId/evaluate
        ├─ Body: { scores: { questionId: score }, feedback, totalScore }
        │
        ├─→ Validate: Scores within range (0 to question points)
        ├─→ Update: Attempt
        │   ├─ score = totalScore
        │   ├─ evaluatedBy = teacherId
        │   ├─ evaluatedAt = now()
        │   ├─ evaluationNotes = feedback
        │   └─ isPassed = (score >= passingScore)
        │
        ├─→ Update: AssessmentAnalytics (same as auto-grade)
        │
        └─→ Send: Notification to student with results
            └─ Return: { evaluation_complete: true }
```

### 4. AI Evaluation Flow

```
[Attempt Submitted] → POST /api/v1/attempts/:attemptId/ai-evaluate
    │
    ├─→ For each AI-evaluable question (essay, AI interview):
    │   │
    │   ├─→ Prepare: Context for AI
    │   │   ├─ Question text
    │   │   ├─ Student answer
    │   │   ├─ Evaluation criteria
    │   │   └─ Rubric/expected answer
    │   │
    │   ├─→ Call: OpenAI API / Custom AI Service
    │   │   ├─ Prompt: "Evaluate this answer..."
    │   │   ├─ Response: { score, feedback, strengths, weaknesses }
    │   │   └─ Timeout: 30 seconds max
    │   │
    │   └─→ Parse: AI response
    │       ├─ Extract: Numeric score
    │       ├─ Extract: Qualitative feedback
    │       └─ Store: In aiFeedback.byQuestion[qId]
    │
    ├─→ Generate: Overall AI feedback
    │   ├─ Aggregate: Scores from all questions
    │   ├─ Identify: Common strengths/weaknesses
    │   └─ Store: In aiFeedback.overall
    │
    ├─→ Update: Attempt
    │   ├─ aiFeedback = { overall, byQuestion }
    │   ├─ score = calculated score
    │   └─ evaluationStatus = 'ai_evaluated'
    │
    └─→ Return: AI evaluation results
```

### 5. Analytics Calculation Flow

```
[Trigger: After scoring] → Update AssessmentAnalytics
    │
    ├─→ Find or Create: Analytics record for (assessmentId, userId)
    │
    ├─→ Update: Basic Metrics
    │   ├─ totalAttempts++
    │   ├─ bestScore = max(all attempt scores)
    │   ├─ averageScore = avg(all attempt scores)
    │   └─ score = latest attempt score
    │
    ├─→ Calculate: Skill Breakdown
    │   ├─ Group: Questions by skillTags
    │   ├─ For each skill:
    │   │   ├─ correct = count(correct answers with this skill)
    │   │   ├─ total = count(questions with this skill)
    │   │   └─ percentage = (correct / total) * 100
    │   └─ Store: In skillBreakdown JSONB
    │
    ├─→ Calculate: Improvement Trend
    │   ├─ Fetch: All attempt scores in chronological order
    │   ├─ Calculate: Trend (improving/declining/stable)
    │   ├─ Calculate: Average improvement per attempt
    │   └─ Store: In improvementTrend JSONB
    │
    ├─→ Identify: Strengths & Weaknesses
    │   ├─ Strengths = skills with >80% score
    │   ├─ Weaknesses = skills with <50% score
    │   └─ Store: In strengths[], weaknesses[] arrays
    │
    ├─→ Generate: Recommendations
    │   ├─ Based on: Weaknesses, difficulty level
    │   ├─ Suggest: Topics to study, practice assessments
    │   └─ Store: In recommendations[] array
    │
    ├─→ Calculate: Placement Readiness
    │   ├─ Score >= 85% → HIGHLY_READY
    │   ├─ Score >= 70% → READY
    │   ├─ Score < 70% → NOT_READY
    │   └─ Store: In placementReadiness enum
    │
    └─→ Mark: lastAnalyzedAt = now()
```

---

## 🔐 Authentication & Authorization Flow

```
[Request] → API Gateway
    │
    ├─→ Extract: JWT from Authorization header
    │   └─ Format: "Bearer <token>"
    │
    ├─→ Validate: JWT Token
    │   ├─ Verify: Signature with secret key
    │   ├─ Check: Expiration (exp claim)
    │   ├─ Check: Issuer (iss claim)
    │   └─ Extract: User payload { sub, email, role, orgId }
    │
    ├─→ Apply: Route Guards
    │   ├─ @Roles(ADMIN, MEMBER) → Check user.role
    │   ├─ @OrganizationGuard → Check user.orgId matches resource
    │   └─ @OwnershipGuard → Check user created the resource
    │
    ├─→ Rate Limiting Check
    │   ├─ Get: Request count from Redis for user
    │   ├─ Check: count < limit (per endpoint)
    │   └─ Increment: Request count with TTL
    │
    └─→ Forward to Controller
        └─ Inject: @CurrentUser() decorator → user payload
```

---

## 💾 Database Schema Relationships

```
┌──────────────────┐
│  organizations   │
└────────┬─────────┘
         │ 1:N
         ▼
┌──────────────────┐         ┌─────────────────┐
│    auth (users)  │ 1:N     │  assessments    │
│                  ├────────►│                 │
│ - id (PK)        │         │ - id (PK)       │
│ - email          │         │ - organizationId│
│ - role           │         │ - createdBy (FK)│
│ - organizationId │         │ - isPublished   │
└──────────────────┘         │ - settings      │
         │                   │ - aiConfig      │
         │                   └────────┬────────┘
         │ 1:N                        │ 1:N
         │                            ▼
         │                   ┌──────────────────┐
         │                   │ assessment_      │
         │                   │   questions      │
         │                   │                  │
         │                   │ - id (PK)        │
         │                   │ - assessmentId   │
         │                   │ - questionType   │
         │                   │ - questionData   │
         │                   │ - points         │
         │                   └──────────────────┘
         │
         │ 1:N
         ▼
┌──────────────────┐
│ assessment_      │
│   attempts       │
│                  │
│ - id (PK)        │
│ - assessmentId   │◄─┐
│ - userId (FK)    │  │ N:1
│ - attemptNumber  │  │
│ - status         │  │
│ - answers JSONB  │  │
│ - score          │  │
│ - aiFeedback     │  │
└────────┬─────────┘  │
         │ 1:1        │
         │            │
         ▼            │
┌──────────────────┐  │
│ assessment_      │  │
│   analytics      │  │
│                  │  │
│ - id (PK)        │  │
│ - assessmentId   ├──┘
│ - userId (FK)    │
│ - attemptId (FK) │
│ - totalAttempts  │
│ - bestScore      │
│ - skillBreakdown │
│ - improvementTrend│
│ - placementReady │
└──────────────────┘
```

---

## 🚀 Deployment Architecture

```
                     ┌─────────────┐
                     │   CloudFlare│
                     │     CDN      │
                     └──────┬──────┘
                            │
                     ┌──────▼──────┐
                     │ Load Balancer│
                     │  (AWS ALB)   │
                     └──────┬──────┘
                            │
           ┌────────────────┼────────────────┐
           │                │                │
    ┌──────▼──────┐  ┌──────▼──────┐ ┌──────▼──────┐
    │  API Server │  │  API Server │ │  API Server │
    │   Instance1 │  │   Instance2 │ │   Instance3 │
    │  (NestJS)   │  │  (NestJS)   │ │  (NestJS)   │
    └──────┬──────┘  └──────┬──────┘ └──────┬──────┘
           │                │                │
           └────────────────┼────────────────┘
                            │
           ┌────────────────┼────────────────┐
           │                │                │
    ┌──────▼──────┐  ┌──────▼──────┐ ┌──────▼──────┐
    │   Redis     │  │  PostgreSQL │ │  S3 Storage │
    │  (Caching)  │  │  (Primary)  │ │  (Files)    │
    └─────────────┘  └──────┬──────┘ └─────────────┘
                            │
                     ┌──────▼──────┐
                     │  PostgreSQL │
                     │  (Replica)  │
                     └─────────────┘
```

---

## 📊 Performance Optimization Strategy

### 1. Database Optimization

```
✅ Indexes on all foreign keys
✅ Indexes on frequently queried fields (status, createdAt, etc.)
✅ Composite indexes for common query patterns
✅ JSONB indexes for skill_breakdown, metadata
✅ Partitioning for attempts table (by month)
✅ Read replicas for analytics queries
```

### 2. Caching Strategy

```
Level 1: Redis Cache
├─ Assessment details (5 min TTL)
├─ Question lists (10 min TTL)
├─ Student analytics (1 hour TTL)
└─ Organization configs (1 day TTL)

Level 2: CDN Cache
├─ Static assets (images, PDFs)
├─ Public assessments
└─ Certificate templates

Cache Invalidation Events:
├─ Assessment updated → Clear assessment cache
├─ Questions modified → Clear question cache
├─ Attempt submitted → Clear analytics cache
└─ Settings changed → Clear config cache
```

### 3. Query Optimization

```
✅ Use pagination (limit/offset or cursor-based)
✅ Select only required fields (no SELECT *)
✅ Use joins instead of N+1 queries
✅ Use database functions for aggregations
✅ Batch operations where possible
✅ Use database views for complex queries
```

---

## 🔔 Event-Driven Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Event Bus (Redis Pub/Sub)            │
└──────┬──────────────────────────────────────────┬───────────┘
       │                                           │
       ▼                                           ▼
┌────────────────┐                        ┌────────────────┐
│  Publishers    │                        │  Subscribers   │
├────────────────┤                        ├────────────────┤
│                │                        │                │
│ • Assessment   │───► assessment.created ──►│ • Notification│
│   Created      │                        │   Service      │
│                │                        │                │
│ • Attempt      │───► attempt.submitted ──►│ • Grading     │
│   Submitted    │                        │   Service      │
│                │                        │                │
│ • Score        │───► score.calculated  ──►│ • Analytics   │
│   Calculated   │                        │   Service      │
│                │                        │                │
│ • Invitation   │───► invitation.sent   ──►│ • Email       │
│   Sent         │                        │   Service      │
└────────────────┘                        └────────────────┘
```

---

## 🎯 Next Steps

1. **Start with Phase 1** - Assessment CRUD APIs
2. **Set up project structure** - Create module folders
3. **Define DTOs** - Request/response schemas
4. **Implement services** - Business logic
5. **Add controllers** - Route handlers
6. **Write tests** - Unit + integration
7. **Deploy MVP** - Get feedback, iterate

**Ready to start building!** 🚀

Pick any endpoint from Phase 1 and let's implement it with the same quality as the Question CRUD we
just completed!
