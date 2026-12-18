# generated-app-storage Specification

## Purpose
让生成的应用在无需账号的前提下保存数据，并在刷新、重新打开和发布后保持可用，同时隔离不同项目、预览命名空间与公开访客。

## Requirements
### Requirement: Storage API surface
The injected runtime SHALL expose `window.atoms.storage` with asynchronous `get(key)`, `set(key, value)`, `remove(key)`, and `keys()` methods, and values MUST round-trip as JSON-compatible data.

#### Scenario: Read a missing key
- **WHEN** the application calls `get` for a key that was never written
- **THEN** the promise resolves to `null`

#### Scenario: Write and read a value
- **WHEN** the application sets a JSON-compatible value and then reads the same key
- **THEN** the read resolves to an equivalent value

#### Scenario: List and remove keys
- **WHEN** the application calls `keys` and then removes one of the returned keys
- **THEN** the key list contains the stored keys and the removed key no longer appears

### Requirement: Runtime readiness
The runtime SHALL initialize before generated application scripts execute, and `window.atoms.storage` MUST be available when the application reads it during startup.

#### Scenario: Startup access
- **WHEN** a generated application calls the storage API in its first script
- **THEN** the API exists and handles the request through the host bridge

### Requirement: Durable persistence
Data written through the API SHALL be persisted server-side and remain available after the preview is refreshed, the project is reopened, and the same anonymous browser profile revisits.

#### Scenario: Reload after writing
- **WHEN** the visitor writes application data, reloads the browser, and reopens the same project
- **THEN** the application reads back the previously written data

### Requirement: Namespace isolation
Preview storage MUST be scoped to the workspace and project, while published-app storage MUST be scoped to the publication and visitor. A scope MUST NOT read or modify data in another scope.

#### Scenario: Another workspace tries to read data
- **WHEN** a request addresses a project storage namespace that belongs to a different workspace
- **THEN** the storage request is rejected without exposing or changing the data

#### Scenario: Two public-app visitors
- **WHEN** two different anonymous visitors use the same published application
- **THEN** each visitor reads and writes only their own storage namespace

### Requirement: Input validation and limits
The host and server MUST validate storage requests, reject unknown operations, invalid keys, unauthorized scopes, and values above the configured size limit with an error, and MUST NOT persist rejected writes or crash the host.

#### Scenario: Oversized value
- **WHEN** the application attempts to store a value above the configured size limit
- **THEN** the request fails with an error and the previously stored value remains unchanged

#### Scenario: Invalid key
- **WHEN** the application uses an empty or overlong key
- **THEN** the request fails with an error and no data is written

### Requirement: Explicit errors
If storage is unavailable or a write fails, the API SHALL reject the promise with a descriptive error, and generated applications MUST be able to render their own error state without corrupting existing data.

#### Scenario: Server failure during write
- **WHEN** the storage backend returns an error for a write request
- **THEN** the storage promise rejects with an error and the previously stored data remains intact
