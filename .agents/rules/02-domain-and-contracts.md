<!-- GENERATED - edit rules/ then run guard sync | sha256:c126136087ed3557 -->
<!-- Scoped globs: packages/domain/**, packages/contracts/** -->
# Domain & Contracts Rules (R5, R11)

- **R5 Paise**: Represent all monetary values inside `packages/domain` as integer paise, and in `packages/contracts` as decimal strings.
- **R11 Purity & Golden Tests**: Keep `packages/domain` 100% pure (zero I/O, zero Nest/DB/framework imports). Write golden-file tests first.
- **Product Rule**: Analysis is a transparent heuristic with `engine_version`. Never claim or imply a credit score will increase.
