# Recipe Book API

A REST API for searching and managing recipes, registering users, and performing natural-language recipe searches with Gemini. Recipe data and users are stored in MongoDB.

## Getting started

### Requirements

- Node.js
- A MongoDB connection string
- A Gemini API key for the AI recipe search endpoint

### Installation

```bash
npm install
```

Copy `.env.example` to `.env` and provide the required values:

```env
MONGO_URI=mongodb_connection_string
TOKEN_SECRET=secret_used_to_sign_access_tokens
GEMINI_API_KEY=gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

Start the API:

```bash
node index.js
```

The server listens on `http://localhost:3000`. All request and response bodies use JSON unless stated otherwise.

## Data shapes

### Recipe payload

The create and update endpoints expect the complete recipe object below.

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `name` | string | Yes | Recipe name. |
| `cuisine` | string | Yes | Name of an existing cuisine in the database. Matching is case-insensitive. |
| `prepTime` | number | Yes | Preparation time in minutes; must be greater than `0`. |
| `cookTime` | number | Yes | Cooking time in minutes; must be greater than `0`. |
| `servings` | number | Yes | Number of servings; must be greater than `0`. |
| `ingredients` | array | Yes | Ingredient objects with `name`, `amount`, and `unit`. |
| `instructions` | array of strings | Yes | Ordered preparation steps. |
| `tags` | array of strings | Yes | Names of existing tags in the database. Values are case-sensitive. |

Example:

```json
{
  "name": "Garlic Chicken Pasta",
  "cuisine": "Italian",
  "prepTime": 15,
  "cookTime": 25,
  "servings": 4,
  "ingredients": [
    { "name": "pasta", "amount": 400, "unit": "g" },
    { "name": "chicken breast", "amount": 2, "unit": "pieces" },
    { "name": "garlic", "amount": 3, "unit": "cloves" }
  ],
  "instructions": [
    "Cook the pasta according to its package instructions.",
    "Cook the chicken and garlic in a pan.",
    "Combine the pasta and chicken, then serve."
  ],
  "tags": ["dinner", "easy"]
}
```

### Authentication

`POST /login` returns a JWT access token that expires after three weeks. Send it to protected endpoints using this header:

```http
Authorization: Bearer ACCESS_TOKEN
```

## Endpoint summary

| Method | Path | Authentication | Description |
| --- | --- | --- | --- |
| `GET` | `/` | No | Basic availability check. |
| `GET` | `/health` | No | Health check. |
| `GET` | `/cuisines` | No | List all cuisines. |
| `GET` | `/tags` | No | List all recipe tags. |
| `GET` | `/recipes` | No | List or filter recipes. |
| `GET` | `/recipes/:id` | No | Get a recipe by ID. |
| `GET` | `/ai/recipes` | No | Search recipes with natural language. |
| `POST` | `/recipes` | No | Create a recipe. |
| `PUT` | `/recipes/:id` | No | Replace a recipe's editable fields. |
| `DELETE` | `/recipes/:id` | No | Delete a recipe. |
| `POST` | `/users` | No | Register a user. |
| `POST` | `/login` | No | Log in and receive an access token. |
| `GET` | `/profile` | Bearer token | Read the authenticated token payload. |
| `POST` | `/checkout` | Bearer token | Perform a mock checkout. |

## Endpoints

### `GET /`

Checks whether the API is reachable. It expects no payload.

```bash
curl http://localhost:3000/
```

Response (`200 OK`, plain text):

```text
Ok
```

### `GET /health`

Returns the health-check message. It expects no payload.

```bash
curl http://localhost:3000/health
```

Response (`200 OK`, plain text):

```text
Still alive
```

### `GET /cuisines`

Returns all cuisines stored in the database. It expects no payload.

```bash
curl http://localhost:3000/cuisines
```

Example response (`200 OK`):

```json
{
  "cuisines": [
    { "_id": "66f120001234567890abcdef", "name": "Italian" },
    { "_id": "66f120001234567890abcdee", "name": "Thai" }
  ]
}
```

### `GET /tags`

Returns all recipe tags stored in the database. It expects no payload.

```bash
curl http://localhost:3000/tags
```

Example response (`200 OK`):

```json
{
  "tags": [
    { "_id": "66f121111234567890abcdef", "name": "dinner" },
    { "_id": "66f122221234567890abcdef", "name": "easy" }
  ]
}
```

### `GET /recipes`

Returns a summary of each recipe matching the optional query-string filters. With no filters, it returns every recipe. Each returned recipe includes only `_id`, `name`, `cuisine`, and `tags`.

| Query parameter | Format | Matching behavior |
| --- | --- | --- |
| `name` | string | Case-insensitive partial match. |
| `cuisine` | string | Case-insensitive partial match against `cuisine.name`. |
| `tags` | comma-separated strings | Recipe must have all supplied tag names. Tag matching is case-sensitive. |
| `ingredients` | comma-separated strings | Recipe must contain all supplied ingredients; each value is a case-insensitive match against `ingredients.name`. |

Example request:

```bash
curl "http://localhost:3000/recipes?cuisine=italian&tags=dinner,easy&ingredients=chicken,garlic"
```

Example response (`200 OK`):

```json
{
  "recipes": [
    {
      "_id": "66f12abc1234567890abcdef",
      "name": "Garlic Chicken Pasta",
      "cuisine": { "_id": "66f120001234567890abcdef", "name": "Italian" },
      "tags": [
        { "_id": "66f121111234567890abcdef", "name": "dinner" },
        { "_id": "66f122221234567890abcdef", "name": "easy" }
      ]
    }
  ]
}
```

### `GET /recipes/:id`

Returns the complete recipe identified by its MongoDB ObjectId. Replace `:id` with the recipe's `_id` value.

```bash
curl http://localhost:3000/recipes/66f12abc1234567890abcdef
```

Example response (`200 OK`):

```json
{
  "_id": "66f12abc1234567890abcdef",
  "name": "Garlic Chicken Pasta",
  "cuisine": {
    "_id": "66f120001234567890abcdef",
    "name": "Italian"
  },
  "prepTime": 15,
  "cookTime": 25,
  "servings": 4,
  "ingredients": [
    { "name": "pasta", "amount": 400, "unit": "g" },
    { "name": "chicken breast", "amount": 2, "unit": "pieces" },
    { "name": "garlic", "amount": 3, "unit": "cloves" }
  ],
  "instructions": [
    "Cook the pasta according to its package instructions.",
    "Cook the chicken and garlic in a pan.",
    "Combine the pasta and chicken, then serve."
  ],
  "tags": [
    { "_id": "66f121111234567890abcdef", "name": "dinner" },
    { "_id": "66f122221234567890abcdef", "name": "easy" }
  ]
}
```

If no recipe has the supplied ID, the endpoint returns `404 Not Found`:

```json
{ "error": "No recipe found with id:66f12abc1234567890abcdef" }
```

The `id` must be a valid MongoDB ObjectId.

### `GET /ai/recipes`

Converts a natural-language query into cuisine, ingredient, and tag filters with Gemini, then returns matching recipes.

| Query parameter | Type | Required | Description |
| --- | --- | --- | --- |
| `query` | string | Yes | A natural-language description of the desired recipes. |

```bash
curl --get http://localhost:3000/ai/recipes \
  --data-urlencode "query=quick healthy Thai soup with coconut"
```

Example response (`200 OK`):

```json
{
  "recipes": []
}
```

If the AI search cannot be completed, the endpoint returns `500`:

```json
{ "error": "Unable to search with AI" }
```

### `POST /recipes`

Creates a recipe. The cuisine and every tag must already exist in their respective database collections. See [Recipe payload](#recipe-payload) for the complete request shape.

```bash
curl -X POST http://localhost:3000/recipes \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Garlic Chicken Pasta",
    "cuisine": "Italian",
    "prepTime": 15,
    "cookTime": 25,
    "servings": 4,
    "ingredients": [
      { "name": "pasta", "amount": 400, "unit": "g" },
      { "name": "chicken breast", "amount": 2, "unit": "pieces" },
      { "name": "garlic", "amount": 3, "unit": "cloves" }
    ],
    "instructions": ["Cook the pasta.", "Cook the chicken.", "Combine and serve."],
    "tags": ["dinner", "easy"]
  }'
```

Example response (`200 OK`):

```json
{
  "message": "Recipe inserted successfully",
  "recipeId": "66f12abc1234567890abcdef"
}
```

Validation errors return `400` with an `error` such as `Missing required fields`, `Invalid cuisine`, or `There are some invalid tags`.

### `PUT /recipes/:id`

Updates the recipe identified by its MongoDB ObjectId. This endpoint expects the complete [recipe payload](#recipe-payload), not a partial patch.

```bash
curl -X PUT http://localhost:3000/recipes/66f12abc1234567890abcdef \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Updated Garlic Chicken Pasta",
    "cuisine": "Italian",
    "prepTime": 10,
    "cookTime": 20,
    "servings": 4,
    "ingredients": [
      { "name": "pasta", "amount": 400, "unit": "g" },
      { "name": "chicken breast", "amount": 2, "unit": "pieces" },
      { "name": "garlic", "amount": 4, "unit": "cloves" }
    ],
    "instructions": ["Cook the pasta.", "Cook the chicken and garlic.", "Combine and serve."],
    "tags": ["dinner", "easy"]
  }'
```

Response (`200 OK`):

```json
{ "message": "Recipe has been updated" }
```

An unknown recipe ID currently returns `400` with `{ "error": "Not found" }`. An invalid ObjectId or another update failure returns `500` with `{ "error": "Cannot update" }`.

### `DELETE /recipes/:id`

Deletes the recipe identified by its MongoDB ObjectId. It expects no request body.

```bash
curl -X DELETE http://localhost:3000/recipes/66f12abc1234567890abcdef
```

Response (`200 OK`):

```json
{ "message": "The recipe has been deleted" }
```

An unknown recipe ID returns `404` with `{ "error": "Not found" }`. An invalid ObjectId or another deletion failure returns `500` with `{ "error": "Unable to delete" }`.

### `POST /users`

Registers a user. The password is hashed before storage.

| Body field | Type | Required | Description |
| --- | --- | --- | --- |
| `email` | string | Yes | User email address. |
| `password` | string | Yes | Plain-text password supplied by the user. It is not stored as plain text. |

```bash
curl -X POST http://localhost:3000/users \
  -H "Content-Type: application/json" \
  -d '{
    "email": "chef@example.com",
    "password": "correct-horse-battery-staple"
  }'
```

Example response (`201 Created`):

```json
{
  "message": "New user has been created",
  "result": {
    "acknowledged": true,
    "insertedId": "66f12abc1234567890abcdef"
  }
}
```

> The current implementation does not reject duplicate email addresses.

### `POST /login`

Authenticates a user and returns a JWT.

| Body field | Type | Required | Description |
| --- | --- | --- | --- |
| `email` | string | Yes | Registered email address. |
| `password` | string | Yes | Plain-text password to verify. |

```bash
curl -X POST http://localhost:3000/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "chef@example.com",
    "password": "correct-horse-battery-staple"
  }'
```

Example response (`200 OK`):

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

Missing fields return `400`. An unknown email or incorrect password returns `401` with `{ "error": "Invalid credentials" }`.

### `GET /profile`

Returns the payload from the authenticated user's token. It expects no request body and requires a Bearer token.

```bash
curl http://localhost:3000/profile \
  -H "Authorization: Bearer ACCESS_TOKEN"
```

Example response (`200 OK`):

```json
{
  "message": "private profile is accessed",
  "user": {
    "user_id": "66f12abc1234567890abcdef",
    "role": "member",
    "iat": 1727100000,
    "exp": 1728914400
  }
}
```

An invalid or expired token returns `403 Forbidden`.

### `POST /checkout`

Performs a mock checkout. It currently expects no request body and requires a Bearer token.

```bash
curl -X POST http://localhost:3000/checkout \
  -H "Authorization: Bearer ACCESS_TOKEN"
```

Response (`200 OK`):

```json
{ "message": "Mock shopping cart checkout" }
```

An invalid or expired token returns `403 Forbidden`.
