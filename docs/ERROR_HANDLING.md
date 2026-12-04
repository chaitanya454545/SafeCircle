# Error Handling

Errors use `{success:false,message,code,errors?}`. Expected request errors have stable codes and suitable HTTP status. Unexpected errors are logged server-side with path/method and return a generic 500 response. Stack traces, SQL details, tokens, and OTP values are not sent in API responses.
