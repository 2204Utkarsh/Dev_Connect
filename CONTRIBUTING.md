# Contributing to DevConnect

Thank you for your interest in contributing to DevConnect!

Contributions that improve functionality, performance, security, documentation, and user experience are welcome.

## Getting Started

1. Fork the repository if you are an external contributor.
2. Clone the repository locally.
3. Configure the frontend and backend using the setup instructions in README.md.
4. Create a separate branch for your changes.

## Branch Naming Conventions

Use descriptive branch names:

- `feature/feature-name`
- `fix/bug-description`
- `docs/documentation-update`
- `refactor/module-name`

## Commit Message Guidelines

Follow the Conventional Commits specification.

Examples:

- `feat(auth): add authentication feature`
- `fix(chat): resolve messaging issue`
- `docs: update project documentation`
- `test: add backend unit tests`
- `refactor(api): simplify controller logic`

## Testing

Before submitting a pull request, verify the following:

### Frontend

```bash
cd client
npm run build
```

### Backend

```bash
cd server
npm test
```

Ensure that existing functionality continues to work.

## Pull Request Guidelines

- Create a pull request targeting the main branch.
- Provide a clear description of your changes.
- Reference the relevant GitHub issue, if available.
- Ensure all required CI checks pass.
- Include screenshots for significant UI changes.
- Avoid committing credentials, environment files, or unnecessary dependencies.

## Code Quality

- Write clean, readable, and maintainable code.
- Follow the existing project structure.
- Avoid unnecessary dependencies.
- Handle errors appropriately.
- Follow secure development practices.

Thank you for helping improve DevConnect!
