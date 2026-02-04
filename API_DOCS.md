# AI Social Media Manager - Complete API Documentation

**Version:** 1.1.0  
**Base URL:** `http://localhost:3000/api`

---

## 📑 Table of Contents
- [Authentication](#authentication)
- [Projects](#projects)
- [Social Accounts](#social-accounts)
- [Updates](#updates)
- [Content Management](#content-management)
- [Telegram Bot](#telegram-bot)
- [GitHub Integration](#github-integration)
- [Error Handling](#error-handling)

---

## 🔐 Authentication
Base path: `/auth`

### Login with GitHub
`GET /auth/github`  
Redirects to GitHub OAuth.

### Auth Callback
`GET /auth/github/callback`  
Internal completion of OAuth flow.

### Get Current User
`GET /auth/me`  
**Auth:** Required  
Returns the profile of the current user.

### Logout
`POST /auth/logout`  
**Auth:** Required  
Clears session cookie.

---

## 📂 Projects
Base path: `/projects`

### List Projects
`GET /projects`  
Returns all projects for the user.

### Create Project
`POST /projects`  
**Body:**
```json
{
  "name": "string (Required)",
  "description": "string",
  "context": "string",
  "targetAudience": "string",
  "tone": "string",
  "website": "string",
  "blockchain": "string"
}
```

### Get Project Details
`GET /projects/:id`  
Returns metadata, social accounts, and project stats.

### Update Project
`PATCH /projects/:id`  
**Body (Partial):**
```json
{
  "name": "string",
  "autoPostEnabled": "boolean",
  "autoPostPlatforms": "string[]",
  "autoPostReviewRequired": "boolean"
}
```

---

## � Social Accounts
Base path: `/projects/:id/social-accounts`

### Add Social Account
`POST /projects/:id/social-accounts`  
**Body:**
```json
{
  "platform": "twitter | instagram | telegram",
  "username": "string",
  "accessToken": "string",
  "refreshToken": "string"
}
```

---

## 📢 Updates
Base path: `/updates`

### Create Update
`POST /updates`  
**Body:**
```json
{
  "projectId": "string (UUID)",
  "content": "string",
  "type": "manual | github_commit | contract_deployment",
  "generateContent": "boolean (Default: true)",
  "autoPost": "boolean (Default: false)"
}
```

### Get Project Updates
`GET /updates/:projectId`

---

## 📝 Content Management
Base path: `/content`

### List Generated Content
`GET /content/:projectId`  
**Query:** `status` (pending, approved, posted)

### Approve & Post
`PUT /content/:id/approve`  
**Body:**
```json
{ "postImmediately": "boolean" }
```

### Delete/Reject Content
`DELETE /content/:id`

---

## 🤖 Telegram Bot
Base path: `/telegram`

### Connect Bot
`POST /telegram/connect`  
**Body:**
```json
{ "projectId": "uuid", "botToken": "string", "chatId": "string" }
```

### Send Message
`POST /telegram/send`  
**Body:**
```json
{ "projectId": "uuid", "message": "string", "parseMode": "HTML | Markdown" }
```

### Send Photo
`POST /telegram/send-photo`  
**Body:**
```json
{ "projectId": "uuid", "photoUrl": "url", "caption": "string" }
```

### Bot Info / Test / Disconnect
- `GET /telegram/info/:projectId`
- `POST /telegram/test` (Body: `{ "chatId": "string" }`)
- `DELETE /telegram/disconnect/:projectId`

---

## 🐙 GitHub Integration
Base path: `/github`

### Repository Management
- `GET /github/repositories`: List available repos.
- `POST /github/connect`: `{ "projectId": "uuid", "repoFullName": "owner/repo" }`
- `DELETE /github/disconnect/:projectId`

### Commit Sync
- `POST /github/sync/:projectId`: `{ "generateUpdate": "boolean" }`
- `GET /github/commits/:projectId`: `?limit=50`

### Webhooks
- `POST /github/webhook/install/:projectId`
- `DELETE /github/webhook/uninstall/:projectId`
- `POST /github/webhook`: Public receiver for GitHub events.

---

## ⚠️ Error Handling
```json
{
  "error": "Error Message",
  "message": "Stack trace (Dev mode only)"
}
```

---

**Last Updated:** February 2, 2026
