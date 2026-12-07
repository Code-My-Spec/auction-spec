// The mail catcher: takes whatever the app sends by SMTP and hands it to the
// suite over HTTP. GET /mail?to=<address> answers that address's mail, oldest
// first, as [{to, subject, text}].
import http from 'node:http';
import { SMTPServer } from 'smtp-server';
import { simpleParser } from 'mailparser';

const smtpPort = Number(process.env.SMTP_PORT ?? 2525);
const httpPort = Number(process.env.MAIL_HTTP_PORT ?? 2526);
const mails = [];

new SMTPServer({
  authOptional: true,
  disabledCommands: ['STARTTLS', 'AUTH'],
  onData(stream, session, done) {
    simpleParser(stream).then((mail) => {
      const to = session.envelope.rcptTo.map((r) => r.address.toLowerCase());
      mails.push({ to, subject: mail.subject ?? '', text: mail.text ?? '' });
      done();
    }, done);
  },
}).listen(smtpPort, '127.0.0.1');

http
  .createServer((req, res) => {
    const to = new URL(req.url, 'http://x').searchParams.get('to')?.toLowerCase();
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(to ? mails.filter((m) => m.to.includes(to)) : mails));
  })
  .listen(httpPort, '127.0.0.1');
