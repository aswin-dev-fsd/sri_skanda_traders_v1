// Admin users, managed by the developer only:  npm run admin:user -- <command>
import { randomUUID } from 'node:crypto';
import { hashPassword, newPassword, USERNAME } from './auth.mjs';
import { query } from './neon.mjs';

const HELP = `Usage: npm run admin:user -- <command>

  list                         Show every user
  add <username> <full name>   Create a user and print their password
  reset <username>             Set a new password and sign them out everywhere
  disable <username>           Block sign-in and sign them out
  enable <username>            Allow sign-in again
  signout <username>           Sign them out on every device

Usernames: 2-32 lowercase letters, digits, dots, hyphens or underscores.`;

const [command, rawUsername, ...rest] = process.argv.slice(2);
const username = rawUsername?.trim().toLowerCase();

function stop(message) {
  console.error(message);
  process.exit(1);
}

function showPassword(password) {
  console.log(`Password for ${username}: ${password}`);
  console.log('Give it to them privately (in person or by phone). It is not shown again.');
}

async function update(sql, done, params = []) {
  const rows = await query(`${sql} WHERE username = $1 RETURNING username`, [username, ...params]);
  if (!rows.length) stop(`No user called "${username}". Run "npm run admin:user -- list".`);
  console.log(done);
}

if (!command || command === 'help') {
  console.log(HELP);
} else if (command === 'list') {
  const rows = await query(`SELECT username, name, CASE WHEN disabled THEN 'disabled' ELSE 'active' END,
    to_char(created_at, 'YYYY-MM-DD') FROM admin_users ORDER BY username`);
  if (!rows.length) console.log('No users yet. Add one with "npm run admin:user -- add <username> <full name>".');
  for (const [name, fullName, state, created] of rows) console.log(`${name.padEnd(20)} ${state.padEnd(9)} ${created}  ${fullName}`);
} else {
  if (!username || !USERNAME.test(username)) stop(HELP);
  if (command === 'add') {
    const name = rest.join(' ').trim();
    if (!name) stop('Add their full name: npm run admin:user -- add <username> <full name>');
    const password = newPassword();
    const rows = await query(`INSERT INTO admin_users (id, username, name, password_hash) VALUES ($1::uuid, $2, $3, $4)
      ON CONFLICT (username) DO NOTHING RETURNING username`, [randomUUID(), username, name, await hashPassword(password)]);
    if (!rows.length) stop(`"${username}" already exists. Use "reset" for a new password.`);
    console.log(`Added ${name} as "${username}".`);
    showPassword(password);
  } else if (command === 'reset') {
    const password = newPassword();
    await update('UPDATE admin_users SET password_hash = $2, session_version = session_version + 1',
      `New password set for "${username}"; their old sessions are signed out.`, [await hashPassword(password)]);
    showPassword(password);
  } else if (command === 'disable') {
    await update('UPDATE admin_users SET disabled = true, session_version = session_version + 1', `"${username}" can no longer sign in.`);
  } else if (command === 'enable') {
    await update('UPDATE admin_users SET disabled = false', `"${username}" can sign in again.`);
  } else if (command === 'signout') {
    await update('UPDATE admin_users SET session_version = session_version + 1', `"${username}" is signed out on every device.`);
  } else {
    stop(HELP);
  }
}
