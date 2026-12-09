# Deploying Omsett to the DigitalOcean droplet

Omsett is a static site. On the droplet it is a folder that nginx serves: no Node process, no
PM2, nothing to keep running. It sits beside audit.icjia.app without touching it.

Two things make it more than "point nginx at a folder":

- **The headers.** The app needs a specific set of response headers. Without them the page
  loads and nothing converts. The build writes them as an nginx snippet, and the site's nginx
  config includes it.
- **The swap.** A build empties its output folder before filling it, so nginx must never serve
  that folder directly. `scripts/publish-static.sh` copies each finished build to
  `releases/<timestamp>` and repoints a `live` link at it in one step.

The nginx side of this is tested: CI serves every build through
[`apps/web/nginx/omsett.conf`](../apps/web/nginx/omsett.conf) and runs the conversion tests
against it. The Forge-specific steps below have **not** been run; they are written from how
Forge lays sites out, and step 6 is where to look first if something differs.

## In order

### 1. DNS (DNSimple)

Add `A` records for `omsett.com` and `www.omsett.com` pointing at the droplet's IP address.
Certificates in step 5 need these to resolve first.

### 2. Server prerequisites (once)

SSH in as `forge` and check:

```
node --version        # needs v24
corepack enable       # provides the pnpm version pinned in package.json
pnpm --version        # 10.x
```

The build also works on Node 22 (the first deploy ran on 22.23), with a warning that the project
asks for 24. To build on 24 without touching the system Node that the audit app runs on, install
nvm for the `forge` user:

```
curl -fsSLo /tmp/nvm-install.sh https://raw.githubusercontent.com/nvm-sh/nvm/4e8758a801eea9479b32a904f31093e410ddaba4/install.sh
echo "045932fe05f0d4247c946f2ec0ec4026dbfd8ce88a5f67ea28d8ea833227f48b  /tmp/nvm-install.sh" | sha256sum -c && bash /tmp/nvm-install.sh
```

That is nvm 0.41.0, fetched by its commit and checked against a known hash before it runs, so
the installer cannot be swapped for something else. Piping a download straight into a shell
runs whatever the server sends.

Then, before the next deploy, pin nvm's default to the system Node:

```
export NVM_DIR="$HOME/.nvm" && . "$NVM_DIR/nvm.sh"
nvm alias default system
```

This matters. The first version nvm installs becomes the default for every new shell, so
without the pin, logging in as `forge` after a deploy would put you on Node 24, and rebuilding
the audit app from that shell would compile it for a Node its running process is not using.
`nvm alias default` should answer `default -> system`, and `node --version` in a fresh login
should still show the system version after a deploy.

`scripts/publish-static.sh` looks for nvm, and when it finds it, installs
and switches to the version in `.nvmrc` for that deploy only. The first line of its output says
which Node it used. Without nvm it uses the system Node.

### 3. Create the site in Forge

- **Domain:** `omsett.com`, with `www.omsett.com` as an alias.
- **Project type:** Static HTML.
- **Repository:** `cschweda/omsett`, branch `main`.
- Under **Advanced settings**:
  - **Web directory:** `/live/public` (the default is `/public`).
  - **Zero downtime deployments:** off. Forge's version gives the site its own `releases` and
    `current` layout; `scripts/publish-static.sh` already builds and then switches a `live` link
    to the new build, and running both would nest one inside the other and change every path
    in this guide.
  - **Root directory** `/`, **Frontend package manager** None, **Push to deploy** on (this is
    the Quick Deploy of step 8), website isolation off.

The site will answer 404 until the first deploy creates `live`.

### 4. Deploy script, then the first deploy

Replace Forge's deploy script with:

```
cd $FORGE_SITE_PATH
git pull origin $FORGE_SITE_BRANCH
scripts/publish-static.sh
```

Press **Deploy Now**. It should end with `Published <timestamp> → …/live`. Do this before
step 6: the nginx config there includes a file that only exists after a build.

### 5. Certificate

In the site's SSL tab, obtain a Let's Encrypt certificate for both names. HTTPS is not optional
here: browsers only allow the multi-threaded WebAssembly the engines use on a secure origin.

### 6. nginx configuration

Edit the site's nginx configuration in Forge. Inside the `server { }` block that listens on 443:

1. Add the include, replacing the path if your site directory differs:

   ```
   include /home/forge/omsett.com/live/headers.nginx;
   ```

2. If Forge's template added its own `add_header X-Frame-Options …` and
   `add_header X-Content-Type-Options …` lines, delete them. The included file sets both, and
   sending each twice with different values is worse than sending it once.

3. Make sure the main location falls back to the app:

   ```
   location / {
       try_files $uri $uri/ /index.html;
   }
   ```

4. Optionally, compress the engines (they shrink by more than half):

   ```
   gzip_types text/css application/javascript application/json application/wasm image/svg+xml;
   ```

Save. Forge tests the configuration and reloads nginx.

### 7. Check it

```
curl -sI https://omsett.com/ | grep -i -E 'cross-origin|x-frame'
```

should show `Cross-Origin-Opener-Policy: same-origin` and
`Cross-Origin-Embedder-Policy: require-corp`. Then open the site, open the browser console, and
type `crossOriginIsolated`. It must say `true`. Convert the sample PNG.

To run the full browser suite against the live site from your own machine:

```
BASE_URL=https://omsett.com pnpm e2e
```

### 8. Push to deploy

With "Push to deploy" on (set when the site was created, or in the site's settings), every push
to `main` runs the deploy script. There is no staging branch
and no cost per deploy.

## Afterwards

- **When the headers change.** nginx reads `headers.nginx` when it starts, not on each
  request, so a deploy that alters the file changes nothing until nginx is reloaded.
  `publish-static.sh` reloads it (`sudo -n service nginx reload`, which Forge allows its user)
  and, where it cannot, prints a warning in the deploy log that is hard to miss. This is rare:
  the part of the security policy that changes with every build lives inside the HTML.
  To be sure of what the site is really sending, ask it:

  ```
  scripts/check-live-headers.sh https://omsett.com
  ```

  It lists each header the build calls for and whether the site sent it.
- **Rolling back.** The last three builds are kept. To go back one:

  ```
  cd /home/forge/omsett.com && ls releases
  ln -sfn releases/<older-timestamp> live.next && mv -T live.next live
  ```

- **Build load.** A deploy runs a build on the droplet for about a minute. If that ever
  competes with the audit app, the alternative is to build in GitHub Actions and copy
  `apps/web/.output` over; the nginx side stays exactly as it is.
- **A CDN later.** Visitors fetch the engines from this one server. They are cached for a year
  and compressed, so it is fine today. When larger engines arrive, a CDN in front of the droplet
  is the fix; `/engines/*` is already marked immutable for it.

## If something is wrong

| Symptom | Cause |
| --- | --- |
| Page loads; dropping a file says "couldn't be read", converting says "the worker crashed" | The headers are not being sent. Check the `include` line, and that nginx was reloaded |
| `crossOriginIsolated` is `false` | The same, or the site is being opened over plain HTTP |
| nginx will not reload: "open() …/headers.nginx failed" | The include was added before the first deploy. Deploy, then save the config again |
| A `.wasm` file downloads but will not start | nginx is not sending `Content-Type: application/wasm`. Current nginx does by default; on an old one, add `application/wasm wasm;` to `mime.types` |
| 404 on every page | `live` does not exist yet (no deploy has finished), or the web directory is not `/live/public` |

## Logs without addresses (optional)

Converting happens in the visitor's browser, so the server never learns what was converted and
cannot log it. What it can log is each request made of it: a page opened, an engine fetched, a
document passed on to the accessibility checker. Out of the box nginx also writes down the
address each request came from and the browser that made it. This replaces that with a line
that has neither. No database is involved: these are plain files that nginx writes and
`logrotate` deletes.

1. Put the format on the server, where nginx reads it for every site:

   ```
   sudo cp apps/web/nginx/omsett-logging.conf /etc/nginx/conf.d/omsett-logging.conf   # run from the repository on the server
   ```

   The path to the repository differs by setup; the file is `apps/web/nginx/omsett-logging.conf`,
   and it can as well be pasted in by hand. It is one `log_format` line.

2. In the site's nginx configuration in Forge, inside the `server { }` block, replace the
   `access_log` line (or add one) with:

   ```
   access_log /var/log/nginx/omsett.com-access.log omsett;
   ```

   Keep whatever name Forge already gives the site's logs (it numbers them, as in
   `3514825-error.log`); the name here is an example. Forge shows the inside of the `server { }`
   block, and may have `access_log off;` there: that is the line to replace. Put the format
   file of step 1 in place first, or saving fails with `unknown log format "omsett"`.

3. nginx's **error log cannot be given a format**, and every line in it has the client's
   address. Keep it to what matters:

   ```
   error_log /var/log/nginx/omsett.com-error.log crit;
   ```

4. Decide how long logs are kept. Forge's servers rotate `/var/log/nginx/*.log` daily and keep
   fourteen; to change that, edit `rotate 14` in `/etc/logrotate.d/nginx`.

5. Save, and check: `sudo nginx -t`, then open the site and

   ```
   sudo tail -3 /var/log/nginx/omsett.com-access.log
   ```

   A line reads `2026-11-24T18:02:11+00:00 GET /_nuxt/workers/engine.worker-abc.js 200 48213 0.004`.
   If it has an address in it, the `access_log` line is not naming the `omsett` format.

6. The old logs still hold addresses until they are rotated away. To be rid of them now:
   `sudo truncate -s 0 /var/log/nginx/omsett.com-access.log.1` and so on, or wait a fortnight.

What to read from it: `grep -c ' /engines/typst' …` is how often the PDF writer was fetched;
`grep -c 'POST /api/accessibility/analyze'` is how many documents were sent to be checked;
`awk '$4 >= 500'` is what went wrong.

## Counting visits, and checking accessibility (both optional)

A copy of Omsett does neither unless you set it up to. Both are set up the same way, and
neither needs a rule typed into nginx: the build writes the rules itself, into the same
`headers.nginx` your server block already includes.

**Counting visits** uses [Plausible](https://plausible.io). No script of Plausible's is
loaded, from Plausible or from anywhere: Omsett's own code reports that a page was opened, in
one small request to your own domain, and nginx passes it on. No third party's code ever runs
in the page where the files are, and the page's security policy is the same with counting on.

**Checking accessibility** offers a visitor a score for a PDF, Word, PowerPoint or Excel file
from a server that does that, such as [audit.icjia.app](https://audit.icjia.app). It is the
one feature that sends a file off a visitor's device, so pressing the button sends nothing: it
shows where the file would go and what the checker keeps, with a button that says "Send this
file and check it". The file goes to your own domain, and nginx passes it on.

### Setting them up

1. **Name them.** They are two lines, and neither is a secret:

   ```
   OMSETT_VISITS_SITE=omsett.com
   OMSETT_ACCESSIBILITY_CHECKER=https://audit.icjia.app
   ```

   The first is your site's name as Plausible lists it. The second is the checker's site.
   For omsett.com they are already in [`site.env`](../site.env), in the repository, so there is
   nothing to do. For a copy of your own, change that file, or delete it and put your lines in
   the site's **Environment** in Forge: `scripts/publish-static.sh` reads lines beginning
   `OMSETT_` from `site.env` and then from the site's `.env`, where a line overrides the same
   line in `site.env`, and ignores everything else in either. Visits are counted only on pages
   served from the site that is named, so a copy left pointing at someone else's name counts
   nothing.

2. **Give nginx a resolver.** The rules look the far end's name up when a request comes, not
   when nginx starts, so that a name that cannot be found at that moment (DNS restarting after an
   upgrade, as on 4 December 2026) cannot stop nginx and every site on the server. For that, nginx
   needs to be told where to ask. In the site's nginx configuration in Forge, inside the
   `server { }` block, after `ssl_dhparam`, add:

   ```nginx
   resolver 127.0.0.53 valid=300s;
   resolver_timeout 5s;
   ```

   `127.0.0.53` is Ubuntu's own resolver (systemd-resolved). Do this **before** deploying: without
   it the rules answer every request with a 502, though nginx itself starts and serves the site.

3. **Deploy.** The build writes the forwarding rules into `headers.nginx`, and the publish
   script reloads nginx because that file changed. If the deploy log ends with a warning that
   nginx could not be reloaded, reload it once from Forge (the server's **Restart → Reload
   nginx**), or as root: `nginx -t && service nginx reload`.

4. **Check.**
   - Visits: open the site, then Plausible's dashboard. The visit should appear within a
     minute. Plausible may go on saying it "couldn't detect" its snippet, because there is
     none to detect; the numbers are what tell you it works. In the browser's developer tools,
     the Network tab shows one request to `/api/event` on your own domain and nothing on
     `plausible.io`.
   - Accessibility: the site's Status page should read "Accessibility checker: Up and
     answering", and a Word file should show "Check accessibility".

To turn either off again, remove its line and deploy.

### What the rules are

For the record, and for a server that is not nginx. Counting visits is one location,
`= /api/event`, that takes a POST of at most 2 KB and passes it to
`https://plausible.io/api/event`. The checker is three: `= /api/accessibility/health` (GET),
`/analyze` (POST, at most 26 MB) and `/reports` (POST, at most 4 MB), each passed to the same
path under the checker's `/api/`. Every one checks the certificate of the server it forwards
to, sends on the visitor's address and nothing else of theirs (no cookie, no authorization),
and refuses any other method. The far end's name is held in a variable, so that nginx looks it
up at each request through the server's `resolver` and never at startup. They are written by `forwardingRules` in
`apps/web/security-headers.ts`, and CI has nginx itself confirm it accepts them.

What a visitor can do about counting is on the site's Settings page: turn it off, or it is off
already if their browser sends Do Not Track or Global Privacy Control.

You do not need the script snippet Plausible gives you, and should not add it: it would run
Plausible's code in the page, which is exactly what this arrangement avoids. Nor does a token
or key belong anywhere here. A Plausible **API key** (for reading your statistics) is a secret
and nothing in Omsett needs it: anything a static site's build can read can end up in a file
the public downloads. The checker is used as any member of the public uses it.
