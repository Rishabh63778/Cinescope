const escapeHtml = (value) => (
    String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character])
)

export const buildPasswordResetEmail = ({ resetUrl, expiresInMinutes }) => {
    const safeUrl = escapeHtml(resetUrl)
    const years = new Date().getFullYear()

    const text = [
        "CineScope",
        "",
        "We received a request to reset the password for your CineScope account.",
        "",
        `Reset your password: ${resetUrl}`,
        "",
        `This link expires in ${expiresInMinutes} minutes and can only be used once.`,
        "",
        "If you did not request a password reset, you can safely ignore this email. Your password will not be changed.",
        "",
        `© ${years} CineScope — Find your next frame.`
    ].join("\n")

    const html = `<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Reset your CineScope password</title>
</head>
<body style="margin:0;padding:0;background:#08090b;color:#f5f2ec;font-family:'Segoe UI',Helvetica,Arial,sans-serif;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
        Reset your CineScope password. This link expires in ${expiresInMinutes} minutes.
    </div>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#08090b;padding:32px 16px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#111419;border:1px solid #262b33;border-radius:18px;overflow:hidden;">
                    <tr>
                        <td style="padding:28px 32px 0;">
                            <div style="font-size:22px;font-weight:800;letter-spacing:-0.03em;color:#f5f2ec;">
                                CineScope<span style="color:#e8b25c;">.</span>
                            </div>
                        </td>
                    </tr>

                    <tr>
                        <td style="padding:28px 32px 8px;">
                            <div style="font-size:12px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:#e8b25c;">
                                Password reset
                            </div>
                            <h1 style="margin:14px 0 0;font-size:28px;line-height:1.2;letter-spacing:-0.03em;color:#f5f2ec;">
                                Choose a new password
                            </h1>
                            <p style="margin:16px 0 0;font-size:15px;line-height:1.7;color:#b9b7b2;">
                                We received a request to reset the password for your CineScope account.
                            </p>
                        </td>
                    </tr>

                    <tr>
                        <td style="padding:24px 32px 8px;">
                            <a href="${safeUrl}" style="display:inline-block;padding:14px 24px;background:#e8b25c;border-radius:999px;color:#1b1408;font-size:15px;font-weight:800;text-decoration:none;">
                                Reset Password
                            </a>
                        </td>
                    </tr>

                    <tr>
                        <td style="padding:18px 32px 0;">
                            <p style="margin:0;font-size:14px;line-height:1.7;color:#b9b7b2;">
                                This link expires in <strong style="color:#f5f2ec;">${expiresInMinutes} minutes</strong>
                                and can only be used once.
                            </p>
                            <p style="margin:14px 0 0;font-size:13px;line-height:1.7;color:#8d9199;">
                                If the button does not work, copy and paste this link into your browser:
                            </p>
                            <p style="margin:8px 0 0;font-size:13px;line-height:1.6;color:#e8b25c;word-break:break-all;">
                                <a href="${safeUrl}" style="color:#e8b25c;text-decoration:underline;">${safeUrl}</a>
                            </p>
                        </td>
                    </tr>

                    <tr>
                        <td style="padding:26px 32px 0;">
                            <div style="padding:16px 18px;background:#171b21;border:1px solid #2a3039;border-radius:12px;">
                                <p style="margin:0;font-size:13px;line-height:1.7;color:#aeb2ba;">
                                    If you did not request a password reset, you can safely ignore this email.
                                    Your password will not be changed.
                                </p>
                            </div>
                        </td>
                    </tr>

                    <tr>
                        <td style="padding:28px 32px 30px;">
                            <p style="margin:0;padding-top:20px;border-top:1px solid #262b33;font-size:12px;line-height:1.6;color:#6f747d;">
                                © ${years} CineScope — Find your next frame.<br />
                                This is an automated message, please do not reply.
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>`

    return {
        subject: "Reset your CineScope password",
        text,
        html
    }
}
