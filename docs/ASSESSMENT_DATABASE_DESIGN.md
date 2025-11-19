# Assessment System Database Design - ERD & Schema

## Database ERD (Entity Relationship Diagram)

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        ASSESSMENT SYSTEM ERD                             │
└─────────────────────────────────────────────────────────────────────────┘

┌─────────────────────┐
│      ORGANIZATION   │ ◄─────┐
│  (Existing Table)   │       │
└─────────────────────┘       │
                              │
┌─────────────────────┐       │
│        AUTH         │ ◄─────┼──┐
│   (Existing Table)  │       │  │
│  Roles: STUDENT,    │       │  │
│        ADMIN,       │       │  │
│        MEMBER       │       │  │
└─────────────────────┘       │  │
                              │  │
                              │  │
        ┌─────────────────────┘  │
        │                         │
        ▼                         ▼
┌────────────────────────────────────────────────────────────┐
│                    ASSESSMENT                                │
│ ────────────────────────────────────────────────────────── │
│ PK: id (UUID)                                               │
│ FK: organization_id → Organization              │
│ FK: created_by → Auth                                       │
│ FK: domain → AssessmentDomain               │
│ FK: category → AssessmentCategory ENUM            │
│                                                             │
│ title (VARCHAR 200)                                        │
│ slug (VARCHAR 200, unique)                                 │
│ description (TEXT)                                         │
│ instructions (TEXT)                                         │y
│ assessment_type (ENUM: MCQ, WRITTEN, AI_MOCK_INTERVIEW)    │
│ creation_method (ENUM: MANUAL, AI_GENERATED, HYBRID)       │
│ difficulty_level (ENUM: EASY, MEDIUM, HARD, EXPERT)        │
│ duration_minutes (INTEGER)                                 │
│ total_questions (INTEGER)                                  │
│ passing_score (DECIMAL 5,2)                                │
│ max_attempts (INTEGER, nullable)                           │
│ is_published (BOOLEAN)                                     │
│ is_active (BOOLEAN)                                        │
│ scheduled_start_at (TIMESTAMPTZ)                           │
│ scheduled_end_at (TIMESTAMPTZ)                             │
│ settings (JSONB)                                           │
│ ai_config (JSONB)                                          │
│ metadata (JSONB)                                           │
│ created_at, updated_at, deleted_at                         │
└────────────────────────────────────────────────────────────┘
        │                              │
        │                              │
        ├──────────────────────────────┼────────────────────────┐
        │                              │                        │
        ▼                              ▼                        ▼
┌──────────────────────┐  ┌──────────────────────────┐  ┌──────────────────────┐
│ ASSESSMENT_QUESTION  │  │   ASSESSMENT_ATTEMPT     │  │ ASSESSMENT_ANALYTICS │
│ ──────────────────── │  │   ────────────────────   │  │ ──────────────────── │
│ PK: id (UUID)        │  │   PK: id (UUID)          │  │ PK: id (UUID)        │
│ FK: assessment_id    │  │   FK: assessment_id      │  │ FK: assessment_id   │
│                      │  │   FK: user_id → Auth     │  │ FK: user_id → Auth   │
│ question_type        │  │                         │  │ FK: attempt_id       │
│ (ENUM: MCQ_SINGLE,   │  │   attempt_number        │  │                      │
│  MCQ_MULTIPLE,       │  │   status                │  │ total_attempts       │
│  SHORT_ANSWER,      │  │   (IN_PROGRESS,          │  │ best_score           │
│  LONG_ANSWER,        │  │    COMPLETED,           │  │ best_percentage      │
│  CODE,               │  │    SUBMITTED,           │  │ average_score        │
│  AI_INTERVIEW)       │  │    ABANDONED,            │  │ skill_breakdown      │
│                      │  │    TIMED_OUT)            │  │ (JSONB)              │
│ question_text (TEXT) │  │                         │  │ domain_score         │
│ question_data        │  │   started_at            │  │ category_score       │
│ (JSONB: options,     │  │   submitted_at           │  │ improvement_trend    │
│  correct_answer,     │  │   time_spent_seconds    │  │ (JSONB)              │
│  explanation,        │  │   score                 │  │ strengths (TEXT[])   │
│  test_cases, etc.)  │  │   percentage_score      │  │ weaknesses (TEXT[])  │
│                      │  │   is_passed             │  │ recommendations      │
│ points (DECIMAL)    │  │   answers (JSONB)        │  │ (TEXT[])             │
│ difficulty          │  │   ai_feedback (JSONB)    │  │ placement_readiness  │
│ (EASY, MEDIUM, HARD)│  │   evaluation_status     │  │ (NOT_READY, READY,   │
│ order (INTEGER)     │  │   evaluated_by → Auth    │  │  HIGHLY_READY)       │
│ time_limit          │  │   evaluated_at          │  │ placement_readiness_ │
│ skill_tags (UUID[]) │  │   evaluation_notes      │  │ score (0-100)        │
│ is_required         │  │   metadata (JSONB)      │  │ last_analyzed_at     │
│ metadata (JSONB)    │  │   created_at, updated_at│  │ created_at, updated_│
│ created_at,         │  │                          │  │ at                   │
│ updated_at          │  │                          │  └──────────────────────┘
└──────────────────────┘  │                          │
                          │                          │
                          │                          │
                          ▼                          │
              ┌───────────────────────────┐         │
              │ ASSESSMENT_ATTEMPT_ANSWER │         │
              │ ───────────────────────── │         │
              │ PK: id (UUID)             │         │
              │ FK: attempt_id            │         │
              │ FK: question_id           │         │
              │ FK: evaluated_by → Auth   │         │
              │      (nullable)           │         │
              │                           │         │
              │ answer_text (TEXT)        │         │
              │ answer_data (JSONB)       │         │
              │ score (DECIMAL)           │         │
              │ max_score (DECIMAL)       │         │
              │ is_correct (BOOLEAN)      │         │
              │ is_evaluated (BOOLEAN)    │         │
              │ evaluated_at              │         │
              │ feedback (TEXT)           │         │
              │ time_spent_seconds        │         │
              │ metadata (JSONB)           │         │
              │ created_at, updated_at     │         │
              └───────────────────────────┘         │
                                                    │
                                                    │
┌───────────────────────────────────────────────────┼──────────────┐
│                                                   │              │
│  ┌─────────────────────┐  ┌─────────────────────┐│              │
│  │ ASSESSMENT_DOMAIN   │  │ ASSESSMENT_CATEGORY ││              │
│  │ ─────────────────── │  │ ─────────────────── ││              │
│  │ PK: id (UUID)       │  │ PK: id (UUID)       ││              │
│  │                     │  │                     ││              │
│  │ name (VARCHAR 100) │  │ name (VARCHAR 100)  ││              │
│  │ slug (VARCHAR 100) │  │ slug (VARCHAR 100)  ││              │
│  │ code (VARCHAR 20)  │  │ code (VARCHAR 20)   ││              │
│  │ Examples:           │  │ Examples:          ││              │
│  │ - SDE               │  │ - APTITUDE         ││              │
│  │ - BDE               │  │ - SOFT_SKILLS      ││              │
│  │ - HR                │  │ - TECHNICAL        ││              │
│  │ - Finance           │  │ - COMMUNICATION    ││              │
│  │ - Marketing         │  │                     ││              │
│  │ description (TEXT)  │  │ description (TEXT) ││              │
│  │ icon (TEXT)         │  │ icon (TEXT)         ││              │
│  │ color (VARCHAR 20)  │  │ color (VARCHAR 20)  ││              │
│  │ display_order       │  │ display_order       ││              │
│  │ is_active           │  │ is_active           ││              │
│  │ created_at,         │  │ created_at,         ││              │
│  │ updated_at          │  │ updated_at          ││              │
│  └─────────────────────┘  └─────────────────────┘│              │
│           │                       │              │              │
│           │                       │              │              │
│           └───────────┬───────────┘              │              │
│                       │                          │              │
│                       ▼                          │              │
│       ┌──────────────────────────────┐            │              │
│       │ ASSESSMENT_SKILL_TAG         │            │              │
│       │ ──────────────────────────── │            │              │
│       │ PK: id (UUID)                │            │              │
│       │ FK: category_id              │            │              │
│       │ FK: domain_id (nullable)      │            │              │
│       │                              │            │              │
│       │ name (VARCHAR 100)           │            │              │
│       │ slug (VARCHAR 100)           │            │              │
│       │ Examples:                    │            │              │
│       │ - Problem Solving            │            │              │
│       │ - Communication              │            │              │
│       │ - React                      │            │              │
│       │ - Python                     │            │              │
│       │ - Leadership                 │            │              │
│       │ description (TEXT)           │            │              │
│       │ is_active                   │            │              │
│       │ created_at, updated_at       │            │              │
│       └──────────────────────────────┘            │              │
│                  │                                 │              │
│                  │                                 │              │
│                  └─────────────────────────────────┘              │
│                                                                   │
│       ┌─────────────────────────────────────────┐                │
│       │ ASSESSMENT_SKILL_TAG_MAPPING            │                │
│       │ ─────────────────────────────────────── │                │
│       │ Composite PK:                           │                │
│       │   - assessment_id → Assessment          │                │
│       │   - skill_tag_id → AssessmentSkillTag   │                │
│       │                                        │                │
│       │ weight (DECIMAL)                       │                │
│       │ created_at                             │                │
│       └─────────────────────────────────────────┘                │
│                                                                   │
└───────────────────────────────────────────────────────────────────┘
```

---

## Detailed Entity Descriptions

### 1. ASSESSMENT (Main Assessment Table)

**Purpose**: Core table storing all assessment metadata and configuration.

| Column             | Type         | Constraints                       | Description                                     |
| ------------------ | ------------ | --------------------------------- | ----------------------------------------------- |
| id                 | UUID         | PRIMARY KEY                       | Unique assessment identifier                    |
| organization_id    | UUID         | FK → Organization, nullable       | Organization this assessment belongs to         |
| created_by         | UUID         | FK → Auth, NOT NULL               | Creator (Admin/Member/Faculty)                  |
| title              | VARCHAR(200) | NOT NULL                          | Assessment title                                |
| slug               | VARCHAR(200) | UNIQUE, NOT NULL                  | URL-friendly identifier                         |
| description        | TEXT         | nullable                          | Assessment description                          |
| instructions       | TEXT         | nullable                          | Instructions for students                       |
| assessment_type    | ENUM         | NOT NULL                          | MCQ, WRITTEN, AI_MOCK_INTERVIEW, MIXED          |
| creation_method    | ENUM         | NOT NULL                          | MANUAL, AI_GENERATED, HYBRID                    |
| domain_id          | UUID         | FK → AssessmentDomain, nullable   | Domain (SDE, BDE, HR, etc.)                     |
| category_id        | UUID         | FK → AssessmentCategory, nullable | Category (Aptitude, Soft Skills, etc.)          |
| difficulty_level   | ENUM         | nullable                          | EASY, MEDIUM, HARD, EXPERT                      |
| duration_minutes   | INTEGER      | nullable, > 0                     | Time limit in minutes                           |
| total_questions    | INTEGER      | nullable, > 0                     | Number of questions                             |
| passing_score      | DECIMAL(5,2) | nullable, 0-100                   | Minimum score to pass (%)                       |
| max_attempts       | INTEGER      | nullable, > 0                     | Max attempts allowed (NULL = unlimited)         |
| is_published       | BOOLEAN      | NOT NULL, default false           | Whether assessment is live                      |
| is_active          | BOOLEAN      | NOT NULL, default true            | Active status                                   |
| scheduled_start_at | TIMESTAMPTZ  | nullable                          | Optional scheduled start                        |
| scheduled_end_at   | TIMESTAMPTZ  | nullable                          | Optional scheduled end                          |
| settings           | JSONB        | nullable, default {}              | Flexible settings (shuffle, show answers, etc.) |
| ai_config          | JSONB        | nullable, default {}              | AI generation parameters                        |
| metadata           | JSONB        | nullable, default {}              | Additional metadata                             |
| created_at         | TIMESTAMPTZ  | NOT NULL                          | Creation timestamp                              |
| updated_at         | TIMESTAMPTZ  | NOT NULL                          | Last update timestamp                           |
| deleted_at         | TIMESTAMPTZ  | nullable                          | Soft delete timestamp                           |

**Indexes**:

- `idx_assessment_org_id` on (organization_id)
- `idx_assessment_created_by` on (created_by)
- `idx_assessment_type` on (assessment_type)
- `idx_assessment_domain` on (domain_id)
- `idx_assessment_category` on (category_id)
- `idx_assessment_published` on (is_published)
- `idx_assessment_active` on (is_active, deleted_at)
- `idx_assessment_slug` on (slug)
- `idx_assessment_created_at` on (created_at)

---

### 2. ASSESSMENT_DOMAIN (Domain Catalog)

**Purpose**: Master list of assessment domains.

| Column        | Type         | Constraints            | Description               |
| ------------- | ------------ | ---------------------- | ------------------------- |
| id            | UUID         | PRIMARY KEY            | Unique domain identifier  |
| name          | VARCHAR(100) | NOT NULL               | Domain name               |
| slug          | VARCHAR(100) | UNIQUE, NOT NULL       | URL-friendly identifier   |
| code          | VARCHAR(20)  | UNIQUE, NOT NULL       | Short code (SDE, BDE, HR) |
| description   | TEXT         | nullable               | Domain description        |
| icon          | TEXT         | nullable               | Icon URL                  |
| color         | VARCHAR(20)  | nullable               | Color code for UI         |
| display_order | INTEGER      | NOT NULL, default 0    | Display order             |
| is_active     | BOOLEAN      | NOT NULL, default true | Active status             |
| created_at    | TIMESTAMPTZ  | NOT NULL               | Creation timestamp        |
| updated_at    | TIMESTAMPTZ  | NOT NULL               | Last update timestamp     |

**Example Data**:

- SDE (Software Development Engineer)
- BDE (Business Development Executive)
- HR (Human Resources)
- Finance
- Marketing
- Data Science
- DevOps

---

### 3. ASSESSMENT_CATEGORY (Category Catalog)

**Purpose**: Master list of assessment categories.

| Column        | Type         | Constraints            | Description                |
| ------------- | ------------ | ---------------------- | -------------------------- |
| id            | UUID         | PRIMARY KEY            | Unique category identifier |
| name          | VARCHAR(100) | NOT NULL               | Category name              |
| slug          | VARCHAR(100) | UNIQUE, NOT NULL       | URL-friendly identifier    |
| code          | VARCHAR(20)  | UNIQUE, NOT NULL       | Short code                 |
| description   | TEXT         | nullable               | Category description       |
| icon          | TEXT         | nullable               | Icon URL                   |
| color         | VARCHAR(20)  | nullable               | Color code for UI          |
| display_order | INTEGER      | NOT NULL, default 0    | Display order              |
| is_active     | BOOLEAN      | NOT NULL, default true | Active status              |
| created_at    | TIMESTAMPTZ  | NOT NULL               | Creation timestamp         |
| updated_at    | TIMESTAMPTZ  | NOT NULL               | Last update timestamp      |

**Example Data**:

- APTITUDE
- SOFT_SKILLS
- TECHNICAL
- COMMUNICATION
- LEADERSHIP
- PROBLEM_SOLVING

---

### 4. ASSESSMENT_SKILL_TAG (Skills Tagging)

**Purpose**: Granular skill tags for detailed tracking.

| Column      | Type         | Constraints                       | Description                  |
| ----------- | ------------ | --------------------------------- | ---------------------------- |
| id          | UUID         | PRIMARY KEY                       | Unique tag identifier        |
| name        | VARCHAR(100) | NOT NULL                          | Tag name                     |
| slug        | VARCHAR(100) | UNIQUE, NOT NULL                  | URL-friendly identifier      |
| category_id | UUID         | FK → AssessmentCategory, NOT NULL | Category this tag belongs to |
| domain_id   | UUID         | FK → AssessmentDomain, nullable   | Domain this tag belongs to   |
| description | TEXT         | nullable                          | Tag description              |
| is_active   | BOOLEAN      | NOT NULL, default true            | Active status                |
| created_at  | TIMESTAMPTZ  | NOT NULL                          | Creation timestamp           |
| updated_at  | TIMESTAMPTZ  | NOT NULL                          | Last update timestamp        |

**Example Data**:

- Problem Solving (category: APTITUDE)
- Communication (category: SOFT_SKILLS)
- React (category: TECHNICAL, domain: SDE)
- Python (category: TECHNICAL, domain: SDE)
- Leadership (category: SOFT_SKILLS)

---

### 5. ASSESSMENT_QUESTION (Question Bank)

**Purpose**: Individual questions within assessments.

| Column        | Type          | Constraints               | Description                                                             |
| ------------- | ------------- | ------------------------- | ----------------------------------------------------------------------- |
| id            | UUID          | PRIMARY KEY               | Unique question identifier                                              |
| assessment_id | UUID          | FK → Assessment, NOT NULL | Parent assessment                                                       |
| question_type | ENUM          | NOT NULL                  | MCQ_SINGLE, MCQ_MULTIPLE, SHORT_ANSWER, LONG_ANSWER, CODE, AI_INTERVIEW |
| question_text | TEXT          | NOT NULL                  | Question content                                                        |
| question_data | JSONB         | nullable, default {}      | Flexible question data (see below)                                      |
| points        | DECIMAL(10,2) | NOT NULL, default 1.0     | Points for this question                                                |
| difficulty    | ENUM          | nullable                  | EASY, MEDIUM, HARD                                                      |
| order         | INTEGER       | NOT NULL, default 0       | Display order within assessment                                         |
| time_limit    | INTEGER       | nullable, > 0             | Time limit in seconds                                                   |
| skill_tags    | UUID[]        | nullable, default []      | Array of skill tag IDs                                                  |
| is_required   | BOOLEAN       | NOT NULL, default true    | Whether question is mandatory                                           |
| metadata      | JSONB         | nullable, default {}      | Additional metadata                                                     |
| created_at    | TIMESTAMPTZ   | NOT NULL                  | Creation timestamp                                                      |
| updated_at    | TIMESTAMPTZ   | NOT NULL                  | Last update timestamp                                                   |

**question_data JSONB Structure**:

For MCQ:

```json
{
  "options": ["Option A", "Option B", "Option C", "Option D"],
  "correctAnswer": "A",
  "explanation": "Explanation text",
  "multipleCorrect": false
}
```

For Code:

```json
{
  "language": "python",
  "testCases": [
    { "input": "5", "output": "120", "expected": "120" },
    { "input": "0", "output": "1", "expected": "1" }
  ],
  "starterCode": "def factorial(n):\n    # Your code here\n    pass",
  "timeout": 10
}
```

For AI Interview:

```json
{
  "prompt": "Explain the concept of REST APIs",
  "evaluationCriteria": ["clarity", "completeness", "examples"],
  "duration": 300
}
```

---

### 6. ASSESSMENT_ATTEMPT (Student Attempts)

**Purpose**: Tracks each student's attempt at an assessment.

| Column             | Type          | Constraints               | Description                                             |
| ------------------ | ------------- | ------------------------- | ------------------------------------------------------- |
| id                 | UUID          | PRIMARY KEY               | Unique attempt identifier                               |
| assessment_id      | UUID          | FK → Assessment, NOT NULL | Assessment attempted                                    |
| user_id            | UUID          | FK → Auth, NOT NULL       | Student who attempted                                   |
| attempt_number     | INTEGER       | NOT NULL, > 0             | Attempt sequence (1, 2, 3...)                           |
| status             | ENUM          | NOT NULL                  | IN_PROGRESS, COMPLETED, SUBMITTED, ABANDONED, TIMED_OUT |
| started_at         | TIMESTAMPTZ   | NOT NULL                  | When attempt started                                    |
| submitted_at       | TIMESTAMPTZ   | nullable                  | When attempt was submitted                              |
| time_spent_seconds | INTEGER       | nullable, >= 0            | Total time spent                                        |
| score              | DECIMAL(10,2) | nullable                  | Total score achieved                                    |
| percentage_score   | DECIMAL(5,2)  | nullable, 0-100           | Percentage score                                        |
| is_passed          | BOOLEAN       | nullable                  | Whether passed (based on passingScore)                  |
| answers            | JSONB         | nullable, default {}      | Snapshot of answers (for quick access)                  |
| ai_feedback        | JSONB         | nullable, default {}      | AI-generated feedback                                   |
| evaluation_status  | ENUM          | NOT NULL                  | PENDING, EVALUATED, AI_EVALUATING                       |
| evaluated_by       | UUID          | FK → Auth, nullable       | Manual evaluator                                        |
| evaluated_at       | TIMESTAMPTZ   | nullable                  | When evaluated                                          |
| evaluation_notes   | TEXT          | nullable                  | Evaluator notes                                         |
| metadata           | JSONB         | nullable, default {}      | Additional metadata                                     |
| created_at         | TIMESTAMPTZ   | NOT NULL                  | Creation timestamp                                      |
| updated_at         | TIMESTAMPTZ   | NOT NULL                  | Last update timestamp                                   |

**Unique Constraint**: (assessment_id, user_id, attempt_number)

**Indexes**:

- `idx_assessment_attempt_assessment` on (assessment_id)
- `idx_assessment_attempt_user` on (user_id)
- `idx_assessment_attempt_status` on (status)
- `idx_assessment_attempt_assessment_user` on (assessment_id, user_id)
- `idx_assessment_attempt_submitted` on (submitted_at)

---

### 7. ASSESSMENT_ATTEMPT_ANSWER (Detailed Answers)

**Purpose**: Stores detailed answer for each question in an attempt.

| Column             | Type          | Constraints                       | Description                             |
| ------------------ | ------------- | --------------------------------- | --------------------------------------- |
| id                 | UUID          | PRIMARY KEY                       | Unique answer identifier                |
| attempt_id         | UUID          | FK → AssessmentAttempt, NOT NULL  | Parent attempt                          |
| question_id        | UUID          | FK → AssessmentQuestion, NOT NULL | Question answered                       |
| answer_text        | TEXT          | nullable                          | Student's answer text                   |
| answer_data        | JSONB         | nullable, default {}              | Structured answer data (see below)      |
| score              | DECIMAL(10,2) | nullable, >= 0                    | Points awarded                          |
| max_score          | DECIMAL(10,2) | nullable, > 0                     | Maximum possible points                 |
| is_correct         | BOOLEAN       | nullable                          | Whether answer is correct (auto-graded) |
| is_evaluated       | BOOLEAN       | NOT NULL, default false           | Whether manually evaluated              |
| evaluated_by       | UUID          | FK → Auth, nullable               | Evaluator                               |
| evaluated_at       | TIMESTAMPTZ   | nullable                          | Evaluation timestamp                    |
| feedback           | TEXT          | nullable                          | Feedback on answer                      |
| time_spent_seconds | INTEGER       | nullable, >= 0                    | Time spent on this question             |
| metadata           | JSONB         | nullable, default {}              | Additional metadata                     |
| created_at         | TIMESTAMPTZ   | NOT NULL                          | Creation timestamp                      |
| updated_at         | TIMESTAMPTZ   | NOT NULL                          | Last update timestamp                   |

**Unique Constraint**: (attempt_id, question_id)

**answer_data JSONB Structure**:

For MCQ:

```json
{
  "selectedOption": "A",
  "isCorrect": true
}
```

For Code:

```json
{
  "code": "def factorial(n):\n    if n == 0:\n        return 1\n    return n * factorial(n-1)",
  "testResults": [
    { "testCase": 1, "passed": true, "output": "120" },
    { "testCase": 2, "passed": false, "output": "0", "expected": "1" }
  ],
  "passed": 5,
  "total": 10
}
```

For Written:

```json
{
  "text": "Student's written answer...",
  "wordCount": 250
}
```

---

### 8. ASSESSMENT_ANALYTICS (Performance Tracking)

**Purpose**: Pre-aggregated analytics for performance tracking and reporting.

| Column                    | Type          | Constraints                      | Description                       |
| ------------------------- | ------------- | -------------------------------- | --------------------------------- |
| id                        | UUID          | PRIMARY KEY                      | Unique analytics identifier       |
| assessment_id             | UUID          | FK → Assessment, NOT NULL        | Assessment                        |
| user_id                   | UUID          | FK → Auth, NOT NULL              | Student                           |
| attempt_id                | UUID          | FK → AssessmentAttempt, nullable | Latest attempt (for quick access) |
| total_attempts            | INTEGER       | NOT NULL, default 0              | Total attempts made               |
| best_score                | DECIMAL(10,2) | nullable                         | Best score achieved               |
| best_percentage           | DECIMAL(5,2)  | nullable, 0-100                  | Best percentage                   |
| average_score             | DECIMAL(10,2) | nullable                         | Average score                     |
| average_percentage        | DECIMAL(5,2)  | nullable, 0-100                  | Average percentage                |
| last_attempt_at           | TIMESTAMPTZ   | nullable                         | Last attempt timestamp            |
| total_time_spent          | INTEGER       | nullable, >= 0                   | Total time spent (seconds)        |
| skill_breakdown           | JSONB         | nullable, default {}             | Score breakdown by skill tags     |
| domain_score              | DECIMAL(5,2)  | nullable, 0-100                  | Score in domain                   |
| category_score            | DECIMAL(5,2)  | nullable, 0-100                  | Score in category                 |
| improvement_trend         | JSONB         | nullable, default {}             | Trend data across attempts        |
| strengths                 | TEXT[]        | nullable, default []             | Identified strengths              |
| weaknesses                | TEXT[]        | nullable, default []             | Identified areas for improvement  |
| recommendations           | TEXT[]        | nullable, default []             | AI/Manual recommendations         |
| placement_readiness       | ENUM          | nullable                         | NOT_READY, READY, HIGHLY_READY    |
| placement_readiness_score | DECIMAL(5,2)  | nullable, 0-100                  | Readiness score                   |
| last_analyzed_at          | TIMESTAMPTZ   | nullable                         | Last analysis timestamp           |
| created_at                | TIMESTAMPTZ   | NOT NULL                         | Creation timestamp                |
| updated_at                | TIMESTAMPTZ   | NOT NULL                         | Last update timestamp             |

**Unique Constraint**: (assessment_id, user_id)

**skill_breakdown JSONB Structure**:

```json
{
  "problem_solving": {
    "score": 85,
    "questions": 10,
    "percentage": 85.0
  },
  "communication": {
    "score": 78,
    "questions": 8,
    "percentage": 97.5
  }
}
```

**improvement_trend JSONB Structure**:

```json
{
  "attempts": [1, 2, 3],
  "scores": [65, 72, 80],
  "percentages": [65.0, 72.0, 80.0],
  "trend": "improving"
}
```

---

### 9. ASSESSMENT_SKILL_TAG_MAPPING (Many-to-Many)

**Purpose**: Links assessments to multiple skill tags with weights.

| Column        | Type         | Constraints                       | Description                        |
| ------------- | ------------ | --------------------------------- | ---------------------------------- |
| assessment_id | UUID         | FK → Assessment, NOT NULL         | Assessment                         |
| skill_tag_id  | UUID         | FK → AssessmentSkillTag, NOT NULL | Skill tag                          |
| weight        | DECIMAL(5,2) | nullable, 0-100                   | Weight of this skill in assessment |
| created_at    | TIMESTAMPTZ  | NOT NULL                          | Creation timestamp                 |

**Composite Primary Key**: (assessment_id, skill_tag_id)

---

## Enum Types

### AssessmentType

```
- MCQ
- WRITTEN
- AI_MOCK_INTERVIEW
- MIXED
```

### CreationMethod

```
- MANUAL
- AI_GENERATED
- HYBRID
```

### DifficultyLevel

```
- EASY
- MEDIUM
- HARD
- EXPERT
```

### QuestionType

```
- MCQ_SINGLE
- MCQ_MULTIPLE
- SHORT_ANSWER
- LONG_ANSWER
- CODE
- AI_INTERVIEW
```

### AttemptStatus

```
- IN_PROGRESS
- COMPLETED
- SUBMITTED
- ABANDONED
- TIMED_OUT
```

### EvaluationStatus

```
- PENDING
- EVALUATED
- AI_EVALUATING
```

### PlacementReadiness

```
- NOT_READY
- READY
- HIGHLY_READY
```

---

## Key Relationships

1. **Assessment → AssessmentQuestion**: One-to-Many (One assessment has many questions)
2. **Assessment → AssessmentAttempt**: One-to-Many (One assessment has many attempts)
3. **Assessment → AssessmentAnalytics**: One-to-Many (One assessment has analytics for multiple
   users)
4. **AssessmentAttempt → AssessmentAttemptAnswer**: One-to-Many (One attempt has many answers)
5. **AssessmentDomain → Assessment**: One-to-Many (One domain has many assessments)
6. **AssessmentCategory → Assessment**: One-to-Many (One category has many assessments)
7. **AssessmentCategory → AssessmentSkillTag**: One-to-Many (One category has many skill tags)
8. **AssessmentDomain → AssessmentSkillTag**: One-to-Many (One domain has many skill tags)
9. **Assessment ↔ AssessmentSkillTag**: Many-to-Many (via AssessmentSkillTagMapping)
10. **Auth → Assessment**: One-to-Many (Creator/Student relationships)
11. **Organization → Assessment**: One-to-Many (Organization can have many assessments)

---

## Sample Queries

### Get all assessments for a domain

```sql
SELECT a.*, d.name as domain_name, c.name as category_name
FROM assessments a
LEFT JOIN assessment_domains d ON a.domain_id = d.id
LEFT JOIN assessment_categories c ON a.category_id = c.id
WHERE a.domain_id = 'domain-uuid'
  AND a.is_published = true
  AND a.deleted_at IS NULL;
```

### Get student performance analytics

```sql
SELECT
  a.title,
  aa.best_percentage,
  aa.placement_readiness,
  aa.skill_breakdown,
  aa.recommendations
FROM assessment_analytics aa
JOIN assessments a ON aa.assessment_id = a.id
WHERE aa.user_id = 'student-uuid'
ORDER BY aa.last_attempt_at DESC;
```

### Get assessment attempt with answers

```sql
SELECT
  at.*,
  q.question_text,
  q.question_type,
  ans.answer_text,
  ans.score,
  ans.is_correct,
  ans.feedback
FROM assessment_attempts at
JOIN assessment_attempt_answers ans ON at.id = ans.attempt_id
JOIN assessment_questions q ON ans.question_id = q.id
WHERE at.id = 'attempt-uuid'
ORDER BY q.order;
```

---

## Design Principles

1. **Flexibility**: JSONB fields allow schema evolution without migrations
2. **Performance**: Comprehensive indexing on foreign keys and query patterns
3. **Scalability**: UUID primary keys, normalized structure
4. **Tracking**: Detailed analytics for placement readiness
5. **AI Integration**: Dedicated fields for AI-generated content and feedback
6. **Soft Deletes**: Main entities support soft deletion
7. **Audit Trail**: Created/updated timestamps on all tables
8. **Data Integrity**: Check constraints, foreign keys, unique constraints

---

This design provides 100% flexibility for tracking student performance across different assessment
types, domains, and categories while maintaining data integrity and performance.
