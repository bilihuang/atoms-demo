# publishing Specification

## Purpose
让访客把满意的应用版本发布为稳定的公开链接，并在继续迭代后重新发布，同时保证公开页只提供已发布快照和访客隔离的数据。

## Requirements
### Requirement: Publish current version
The workspace SHALL let the owner publish the project's current version under a stable, unguessable public URL that opens without login or a workspace cookie.

#### Scenario: First publish
- **WHEN** the owner publishes the current version
- **THEN** the system creates or reuses a public URL and the URL serves the published application without requiring an account

### Requirement: Publication snapshot and update
The public URL SHALL render the published version snapshot; later versions MUST NOT change what the URL serves until the owner republishes, and republishing MUST keep the same URL.

#### Scenario: Iterate without republishing
- **WHEN** the owner creates a new version after publishing and does not republish
- **THEN** the public URL continues to serve the previously published version

#### Scenario: Republish
- **WHEN** the owner republishes the current version
- **THEN** the same public URL serves the new version

### Requirement: Public page boundaries
The public page MUST render the published application with the same sandbox and storage protections and MUST NOT expose chat history, unpublished versions, project metadata, or owner-only data.

#### Scenario: Public page contains only the published app
- **WHEN** a visitor opens a valid public URL
- **THEN** the page shows the published application and does not expose project messages, other versions, or workspace-only controls

#### Scenario: Unknown slug
- **WHEN** a visitor opens a public URL whose slug is unknown
- **THEN** the system returns a not-found page

### Requirement: Publication status
The workspace SHALL show whether the current version differs from the published version and which version the public URL is currently serving.

#### Scenario: Out-of-date publication
- **WHEN** the project has a newer current version than the published version
- **THEN** the workspace indicates that the public URL serves an older version and offers republishing

### Requirement: Public-app visitor isolation
Storage in the published application SHALL be isolated per anonymous visitor and persist across reloads, and MUST NOT be readable from the owner preview namespace or from another visitor.

#### Scenario: Visitor data stays private
- **WHEN** a public visitor saves application data and a different visitor or the owner opens the same public URL
- **THEN** the other scope reads its own empty or separate data rather than the first visitor's data
