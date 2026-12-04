# Validation

JSON body limit is 32 KB. Email, alias, language, consent values, training modules, report category/details, message length, idempotency key, rating, and route ids are checked at the API boundary. Unsupported enums and malformed values return 422. Authentication and role checks apply independently of frontend validation.
