const routes = {
  "/health": ["get"],
  "/config": ["get"],
  "/register": ["post"],
  "/login": ["post"],
  "/forgot": ["post"],
  "/action": ["post"],
  "/oauth/{provider}/start": ["get"],
  "/oauth/{provider}/callback": ["get"],
  "/oauth/exchange": ["post"],
  "/me": ["get", "patch", "delete"],
  "/verify": ["post"],
  "/email": ["patch"],
  "/password": ["post"],
  "/logout": ["post"],
  "/logout-all": ["post"],
  "/sessions": ["get"],
  "/sessions/{id}": ["delete"],
  "/users": ["get"],
  "/users/{id}": ["get"],
  "/users/{id}/relationships": ["get"],
  "/users/{id}/{action}": ["post"],
  "/network": ["get"],
  "/content": ["get", "post"],
  "/content/{id}": ["get", "patch", "delete"],
  "/content/{id}/{action}": ["post"],
  "/content/{id}/comments/{comment}": ["patch", "delete"],
  "/content/{id}/comments/{comment}/vote": ["post"],
  "/trending": ["get"],
  "/communities": ["get", "post"],
  "/communities/{id}/join": ["post"],
  "/notices": ["get", "delete"],
  "/notices/read": ["post"],
  "/notices/{id}": ["patch"],
  "/messages/{id}": ["get", "post", "delete"],
  "/stats": ["get"],
  "/report": ["post"],
  "/upload": ["post"],
  "/admin": ["get"],
  "/admin/users": ["get"],
  "/admin/users/{id}": ["patch", "delete"],
  "/admin/content": ["get"],
  "/admin/content/{id}": ["delete"],
  "/admin/reports": ["get"],
  "/admin/reports/{id}": ["patch"],
};
const bodies = {
  "/register": {
    name: "string",
    username: "string",
    email: "string",
    password: "string",
  },
  "/login": { email: "string", password: "string" },
  "/forgot": { email: "string" },
  "/action": { kind: "string", token: "string", password: "string" },
  "/oauth/exchange": { code: "string" },
  "/password": { old: "string", password: "string" },
  "/content": {
    kind: "string",
    title: "string",
    body: "string",
    code: "string",
    link: "string",
    image: "string",
    open: "boolean",
    tags: "array",
  },
  "/content/{id}/{action}": {
    body: "string",
    parent: "string",
    user: "string",
  },
  "/messages/{id}": { body: "string", attachment: "string" },
  "/report": {
    targetType: "string",
    target: "string",
    contentId: "string",
    reason: "string",
  },
  "/upload": { file: "string" },
  "/communities": { name: "string", description: "string", tags: "array" },
};
export const openapi = {
  openapi: "3.0.3",
  info: {
    title: "DevConnect API",
    version: "2.0.0",
    description:
      "Local development API. Use a login token via Authorize. Optional OAuth, SMTP and Cloudinary require configuration.",
  },
  servers: [{ url: "/api" }],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
  },
  paths: Object.fromEntries(
    Object.entries(routes).map(([path, methods]) => [
      path,
      Object.fromEntries(
        methods.map((method) => [
          method,
          {
            summary: method.toUpperCase() + " " + path,
            security:
              [
                "/health",
                "/config",
                "/register",
                "/login",
                "/forgot",
                "/action",
              ].includes(path) || path.startsWith("/oauth/")
                ? []
                : [{ bearerAuth: [] }],
            parameters: [...path.matchAll(/\{([^}]+)\}/g)].map((m) => ({
              name: m[1],
              in: "path",
              required: true,
              schema: { type: "string" },
            })),
            ...(["post", "patch"].includes(method)
              ? {
                  requestBody: {
                    content: {
                      "application/json": {
                        schema: {
                          type: "object",
                          properties: Object.fromEntries(
                            Object.entries(bodies[path] || {}).map(
                              ([k, type]) => [
                                k,
                                type === "array"
                                  ? { type, items: { type: "string" } }
                                  : { type },
                              ],
                            ),
                          ),
                          additionalProperties: true,
                        },
                      },
                    },
                  },
                }
              : {}),
            responses: {
              200: { description: "Success" },
              201: { description: "Created" },
              400: { description: "Invalid request" },
              401: { description: "Sign-in required" },
              403: { description: "Not allowed" },
              404: { description: "Not found" },
            },
          },
        ]),
      ),
    ]),
  ),
};
