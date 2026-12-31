<?php
declare(strict_types=1);

// Sends membership confirmation emails via Hostinger SMTP (if smtp_pass is configured in
// membership-config.php) with a fallback to PHP mail(). Zero external dependencies.

function mail_clean_header(string $value): string {
    return trim(str_replace(["\r", "\n"], '', $value));
}

function mail_encode_header(string $value): string {
    $clean = mail_clean_header($value);
    if ($clean === '' || preg_match('/^[\x20-\x7E]*$/', $clean) === 1) return $clean;
    return '=?UTF-8?B?' . base64_encode($clean) . '?=';
}

function mail_plan_label(string $plan): string {
    return match ($plan) {
        'general-3' => 'General Membership (3 Years)',
        'general-6' => 'General Membership (6 Years)',
        'life' => 'Lifetime Membership',
        default => $plan,
    };
}

/** @return array{subject: string, text: string, html: string} */
function build_membership_accepted_email(array $member, string $siteUrl): array {
    $isRenew = ($member['mode'] ?? 'new') === 'renew';
    $name = trim((string)($member['name'] ?? '')) ?: 'Member';
    $number = (string)($member['membershipNumber'] ?? '');
    $plan = mail_plan_label((string)($member['plan'] ?? ''));
    $rawExpiry = isset($member['expiryAt']) && is_string($member['expiryAt']) ? trim($member['expiryAt']) : '';
    $expiry = ($member['plan'] ?? '') === 'life' || $rawExpiry === ''
        ? 'Lifetime (No expiry)'
        : substr($rawExpiry, 0, 10);
    $site = rtrim($siteUrl, '/');
    $loginUrl = $site . '/login.html';

    $subject = $isRenew
        ? 'Gurung Samaj Japan - Membership Renewal Confirmed'
        : 'Welcome to Gurung Samaj Japan - Membership Confirmed';
    $headline = $isRenew ? 'Membership Renewal Confirmed' : 'Membership Confirmed';
    $intro = $isRenew
        ? 'Your membership renewal application with Gurung Samaj Japan has been approved.'
        : 'Welcome to Gurung Samaj Japan! Your membership application has been approved and your account is now active.';
    $introNe = $isRenew
        ? 'गुरुङ समाज जापानमा तपाईंको सदस्यता नवीकरण आवेदन स्वीकृत भएको छ।'
        : 'गुरुङ समाज जापानमा स्वागत छ! तपाईंको सदस्यता आवेदन स्वीकृत भएको छ र तपाईंको खाता सक्रिय गरिएको छ।';

    $text = implode("\n", [
        "Dear {$name},",
        "",
        $intro,
        $introNe,
        "",
        "Membership Details:",
        "- Membership Number: {$number}",
        "- Plan: {$plan}",
        "- Membership Expiry Date: {$expiry}",
        "",
        "Website: {$site}/",
        "Member Login: {$loginUrl}",
        "",
        "Thank you for being part of Gurung Samaj Japan.",
        "This is an automated message. Please do not reply directly to this email.",
    ]);

    $eName = htmlspecialchars($name, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $eNumber = htmlspecialchars($number, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $ePlan = htmlspecialchars($plan, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $eExpiry = htmlspecialchars($expiry, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $eSite = htmlspecialchars($site . '/', ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $eLogin = htmlspecialchars($loginUrl, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $eHeadline = htmlspecialchars($headline, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $eIntro = htmlspecialchars($intro, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $eIntroNe = htmlspecialchars($introNe, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');

    $html = <<<HTML
<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 12px;background:#f1f7fe;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#14213a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #d3e3f6;border-radius:14px;overflow:hidden;">
    <tr>
      <td style="background:#2f80d4;padding:20px 24px;color:#ffffff;">
        <div style="font-size:13px;opacity:.9;">Gurung Samaj Japan · गुरुङ समाज जापान</div>
        <h1 style="margin:6px 0 0;font-size:21px;line-height:1.3;">{$eHeadline}</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:24px;">
        <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">Dear <strong>{$eName}</strong>,</p>
        <p style="margin:0 0 8px;font-size:15px;line-height:1.6;">{$eIntro}</p>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#52627f;">{$eIntroNe}</p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f1f7fe;border:1px solid #d3e3f6;border-radius:10px;padding:14px 16px;margin-bottom:20px;">
          <tr>
            <td style="padding:6px 0;font-size:14px;color:#52627f;width:48%;">Membership Number</td>
            <td style="padding:6px 0;font-size:15px;font-weight:700;color:#1b5ea6;letter-spacing:.06em;">{$eNumber}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;font-size:14px;color:#52627f;border-top:1px solid #d3e3f6;">Plan</td>
            <td style="padding:6px 0;font-size:14px;font-weight:600;color:#14213a;border-top:1px solid #d3e3f6;">{$ePlan}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;font-size:14px;color:#52627f;border-top:1px solid #d3e3f6;">Expiry Date</td>
            <td style="padding:6px 0;font-size:14px;font-weight:700;color:#14213a;border-top:1px solid #d3e3f6;">{$eExpiry}</td>
          </tr>
        </table>
        <p style="margin:0 0 18px;">
          <a href="{$eSite}" style="display:inline-block;background:#f2b84b;color:#1b5ea6;text-decoration:none;font-weight:700;font-size:14px;padding:10px 20px;border-radius:999px;margin-right:8px;">Visit Website</a>
          <a href="{$eLogin}" style="display:inline-block;border:1.5px solid #1b5ea6;color:#1b5ea6;text-decoration:none;font-weight:700;font-size:14px;padding:9px 18px;border-radius:999px;">Member Login</a>
        </p>
        <p style="margin:0;font-size:13px;line-height:1.5;color:#52627f;">
          Website: <a href="{$eSite}" style="color:#1b5ea6;">{$eSite}</a>
        </p>
      </td>
    </tr>
    <tr>
      <td style="background:#f8fbff;border-top:1px solid #d3e3f6;padding:14px 24px;font-size:12px;color:#52627f;line-height:1.5;">
        Thank you for being part of Gurung Samaj Japan.<br>
        This is an automated email — please do not reply directly to this address.
      </td>
    </tr>
  </table>
</body>
</html>
HTML;

    return ['subject' => $subject, 'text' => $text, 'html' => $html];
}

function smtp_read($sock): string {
    $response = '';
    while (($line = fgets($sock, 515)) !== false) {
        $response .= $line;
        if (preg_match('/^\d{3} /', $line) === 1) break;
    }
    return $response;
}

function smtp_cmd($sock, string $command, array $expectedCodes): string {
    if (fwrite($sock, $command . "\r\n") === false) {
        throw new RuntimeException('smtp write failed');
    }
    $response = smtp_read($sock);
    $code = (int)substr($response, 0, 3);
    if (!in_array($code, $expectedCodes, true)) {
        throw new RuntimeException("smtp unexpected response ({$code}): " . trim($response));
    }
    return $response;
}

function send_via_smtp(array $cfg, string $from, string $fromName, string $to, string $subject, string $rawHeaders, string $body): bool {
    $host = (string)($cfg['smtp_host'] ?? 'smtp.hostinger.com');
    $port = (int)($cfg['smtp_port'] ?? 465);
    $user = (string)($cfg['smtp_user'] ?? $from);
    $pass = (string)($cfg['smtp_pass'] ?? '');
    $remote = ($port === 465 ? 'ssl://' : '') . $host . ':' . $port;
    $context = stream_context_create([
        'ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'allow_self_signed' => false],
    ]);

    $sock = @stream_socket_client($remote, $errno, $errstr, 12, STREAM_CLIENT_CONNECT, $context);
    if (!$sock) {
        error_log("smtp connect failed ({$errno}): {$errstr}");
        return false;
    }
    stream_set_timeout($sock, 12);

    try {
        $greeting = smtp_read($sock);
        if ((int)substr($greeting, 0, 3) !== 220) {
            throw new RuntimeException('smtp greeting failed: ' . trim($greeting));
        }
        $ehloHost = mail_clean_header(parse_url((string)($cfg['site_url'] ?? 'https://gurungsamajjapan.com'), PHP_URL_HOST) ?: 'gurungsamajjapan.com');
        smtp_cmd($sock, "EHLO {$ehloHost}", [250]);

        if ($port !== 465) {
            smtp_cmd($sock, 'STARTTLS', [220]);
            if (!stream_socket_enable_crypto($sock, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                throw new RuntimeException('smtp starttls failed');
            }
            smtp_cmd($sock, "EHLO {$ehloHost}", [250]);
        }

        smtp_cmd($sock, 'AUTH LOGIN', [334]);
        smtp_cmd($sock, base64_encode($user), [334]);
        smtp_cmd($sock, base64_encode($pass), [235]);
        smtp_cmd($sock, 'MAIL FROM:<' . mail_clean_header($from) . '>', [250]);
        smtp_cmd($sock, 'RCPT TO:<' . mail_clean_header($to) . '>', [250, 251]);
        smtp_cmd($sock, 'DATA', [354]);

        $encodedFrom = mail_encode_header($fromName) . ' <' . mail_clean_header($from) . '>';
        $encodedSubject = mail_encode_header($subject);
        $normalizedHeaders = str_replace(["\r\n", "\r"], "\n", $rawHeaders);
        $normalizedBody = preg_replace('/^\./m', '..', str_replace(["\r\n", "\r"], "\n", $body));
        $message = "From: {$encodedFrom}\n"
            . 'To: <' . mail_clean_header($to) . ">\n"
            . "Subject: {$encodedSubject}\n"
            . $normalizedHeaders . "\n\n"
            . $normalizedBody;
        $message = str_replace("\n", "\r\n", $message);

        if (fwrite($sock, $message . "\r\n.\r\n") === false) {
            throw new RuntimeException('smtp data write failed');
        }
        $result = smtp_read($sock);
        if ((int)substr($result, 0, 3) !== 250) {
            throw new RuntimeException('smtp send rejected: ' . trim($result));
        }
        @fwrite($sock, "QUIT\r\n");
        return true;
    } catch (Throwable $e) {
        error_log('membership email smtp failed: ' . $e->getMessage());
        return false;
    } finally {
        fclose($sock);
    }
}

function send_site_email(array $cfg, string $to, string $subject, string $text, string $html): bool {
    $to = mail_clean_header($to);
    if ($to === '' || !filter_var($to, FILTER_VALIDATE_EMAIL)) {
        error_log('site email skipped: invalid recipient');
        return false;
    }

    $from = mail_clean_header((string)($cfg['mail_from'] ?? 'noreply@gurungsamajjapan.com'));
    $fromName = (string)($cfg['mail_from_name'] ?? 'Gurung Samaj Japan');

    $boundary = 'gsj_' . bin2hex(random_bytes(12));
    $domain = substr(strrchr($from, '@') ?: '@gurungsamajjapan.com', 1);
    $headerLines = [
        'Date: ' . date(DATE_RFC2822),
        'Message-ID: <' . bin2hex(random_bytes(12)) . "@{$domain}>",
        'MIME-Version: 1.0',
        "Content-Type: multipart/alternative; boundary=\"{$boundary}\"",
    ];
    if (!empty($cfg['mail_reply_to']) && filter_var($cfg['mail_reply_to'], FILTER_VALIDATE_EMAIL)) {
        $headerLines[] = 'Reply-To: ' . mail_clean_header((string)$cfg['mail_reply_to']);
    }

    $body = implode("\r\n", [
        "--{$boundary}",
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
        '',
        chunk_split(base64_encode($text), 76, "\r\n"),
        "--{$boundary}",
        'Content-Type: text/html; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
        '',
        chunk_split(base64_encode($html), 76, "\r\n"),
        "--{$boundary}--",
    ]);

    if (!empty($cfg['smtp_pass'])) {
        return send_via_smtp($cfg, $from, $fromName, $to, $subject, implode("\r\n", $headerLines), $body);
    }

    // Fallback when SMTP password isn't configured yet in membership-config.php.
    $mailHeaders = array_merge(
        ['From: ' . mail_encode_header($fromName) . " <{$from}>"],
        $headerLines
    );
    $sent = @mail($to, mail_encode_header($subject), $body, implode("\r\n", $mailHeaders), "-f{$from}");
    if (!$sent) {
        error_log('site email php mail() fallback failed for ' . $to);
    }
    return $sent;
}

function send_membership_accepted_email(array $cfg, array $member): bool {
    $siteUrl = (string)($cfg['site_url'] ?? 'https://gurungsamajjapan.com');
    $msg = build_membership_accepted_email($member, $siteUrl);
    return send_site_email($cfg, (string)($member['email'] ?? ''), $msg['subject'], $msg['text'], $msg['html']);
}

function send_password_reset_email(array $cfg, string $to, string $resetUrl): bool {
    $subject = 'Gurung Samaj Japan - Password Reset Request';
    $text = implode("\n", [
        "Hello,",
        "",
        "We received a request to reset your password for Gurung Samaj Japan.",
        "तपाईंको गुरुङ समाज जापान खाताको पासवर्ड रिसेट गर्न अनुरोध प्राप्त भयो।",
        "",
        "Reset your password using the link below (valid for 30 minutes):",
        $resetUrl,
        "",
        "If you did not request a password reset, you can safely ignore this email.",
        "This is an automated message. Please do not reply directly to this email.",
    ]);

    $eUrl = htmlspecialchars($resetUrl, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $html = <<<HTML
<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 12px;background:#f1f7fe;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#14213a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #d3e3f6;border-radius:14px;overflow:hidden;">
    <tr>
      <td style="background:#2f80d4;padding:20px 24px;color:#ffffff;">
        <div style="font-size:13px;opacity:.9;">Gurung Samaj Japan · गुरुङ समाज जापान</div>
        <h1 style="margin:6px 0 0;font-size:21px;line-height:1.3;">Password Reset Request</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:24px;">
        <p style="margin:0 0 8px;font-size:15px;line-height:1.6;">We received a request to reset the password for your Gurung Samaj Japan account.</p>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#52627f;">तपाईंको गुरुङ समाज जापान खाताको पासवर्ड रिसेट गर्न अनुरोध प्राप्त भयो।</p>
        <p style="margin:0 0 18px;">
          <a href="{$eUrl}" style="display:inline-block;background:#f2b84b;color:#1b5ea6;text-decoration:none;font-weight:700;font-size:15px;padding:12px 24px;border-radius:999px;">Reset Password</a>
        </p>
        <p style="margin:0 0 10px;font-size:13px;line-height:1.5;color:#52627f;">This link expires in <strong>30 minutes</strong> and can only be used once.</p>
        <p style="margin:0;font-size:12px;line-height:1.5;color:#52627f;word-break:break-all;">Or copy this link into your browser:<br><a href="{$eUrl}" style="color:#1b5ea6;">{$eUrl}</a></p>
      </td>
    </tr>
    <tr>
      <td style="background:#f8fbff;border-top:1px solid #d3e3f6;padding:14px 24px;font-size:12px;color:#52627f;line-height:1.5;">
        If you did not request a password reset, you can safely ignore this email.<br>
        This is an automated email — please do not reply directly to this address.
      </td>
    </tr>
  </table>
</body>
</html>
HTML;

    return send_site_email($cfg, $to, $subject, $text, $html);
}
