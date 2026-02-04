# Frontend Implementation Guide

This guide provides practical implementation details for frontend engineers integrating with the Social Media Manager API.

---

## 🔐 Authentication (HTTP-Only Cookies)

The backend uses **Passport.js** with GitHub OAuth. Sessions are managed via an HTTP-only JWT cookie.

### 1. The Auth Flow
1. Redirect the user to `BASE_URL/auth/github` to begin login.
2. After GitHub approval, the browser returns to the backend, which sets a `jwt` cookie and redirects to your `FRONTEND_URL`.

### 2. Making Authenticated Requests
Since the cookie is `HttpOnly`, high-level libraries like `Axios` require `withCredentials: true` to include it in requests.

```typescript
import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:3000/api',
  withCredentials: true, // CRITICAL: Includes the session cookie
});

// Example: Get current user
const getUser = async () => {
  try {
    const { data } = await api.get('/auth/me');
    return data;
  } catch (err) {
    if (err.response?.status === 401) {
      // Redirect to login
    }
  }
};
```

---

## 🐙 GitHub Integration Flow

Connecting a repository is a two-step process in the UI.

### Step 1: Browse Repositories
Fetch the list of repositories the user has access to.
```typescript
const repos = await api.get('/github/repositories');
// [{ fullName: "owner/repo", ... }]
```

### Step 2: Connect to Project
Selected a repo from the list and link it to a project.
```typescript
await api.post('/github/connect', {
  projectId: "uuid",
  repoFullName: "owner/repo"
});
```

### Real-Time Sync (Webhooks)
To support real-time updates without manual syncing, encourage users to "Install Webhook" in your UI:
```typescript
await api.post(`/github/webhook/install/${projectId}`);
```

---

## 📢 The Auto-Post Workflow

The core value proposition is the auto-posting pipeline. Here is how to handle it in the UI.

### 1. Project Settings
Expose a settings panel for each project to manage auto-posting.
```typescript
// PATCH /api/projects/:id
{
  "autoPostEnabled": true,
  "autoPostPlatforms": ["twitter", "telegram"],
  "autoPostContentTypes": ["casual_update", "technical_thread"],
  "autoPostReviewRequired": true // Set to false for "Hands-off" mode
}
```

### 2. Handling "Review Required"
When `autoPostReviewRequired` is `true`, content is generated but not posted.
1. Poll or fetch content: `GET /api/content/:projectId?status=pending`.
2. Map these to "Review Cards" in your UI.
3. Use the **Approve** endpoint to go live:
```typescript
// Approve and post immediately
await api.put(`/api/content/${contentId}/approve`, {
  postImmediately: true 
});
```

---

## 🤖 Telegram Configuration

Telegram requires a Bot Token and a Chat ID.
- Provide instructions in your UI on how to get these (see `API_DOCS.md` for the logic).
- Use `POST /api/telegram/test` to validate the bot can reach the chat before saving.

---

## ⚠️ Common Pitfalls

1. **CORS**: Ensure your `FRONTEND_URL` matches exactly what is in the backend's `.env`.
2. **Missing Token**: If you get `401 Unauthorized`, checking the "Application" tab in Chrome DevTools to see if the `jwt` cookie is present.
3. **Partial Success**: The Multi-Platform service might succeed on Twitter but fail on Telegram. Always check the `postResults` object in the response.

---

**Last Updated:** February 2, 2026
