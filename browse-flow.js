import http from 'k6/http';
import { check, group, sleep, fail } from 'k6';

const BASE = __ENV.BASE_URL || 'https://petstore.octoperf.com';
const USERNAME = __ENV.PETSTORE_USER;
const PASSWORD = __ENV.PETSTORE_PASSWORD;

// VUS=1 (default): smoke test. The public demo is shared, so it is capped at 5.
// 100 users only against your own copy: -e BASE_URL=... -e VUS=100
const requested = Number(__ENV.VUS || 1);
const VUS = BASE.includes('octoperf.com') ? Math.min(requested, 5) : requested;

const thresholds = {
  http_req_failed: ['rate<0.01'],
  http_req_duration: ['p(95)<1500'],
  checks: ['rate>0.99'],
};

export const options = VUS === 1
  ? { vus: 1, iterations: 1, thresholds }
  : {
      stages: [
        { duration: __ENV.RAMP_UP || '30s', target: VUS },
        { duration: __ENV.HOLD || '2m', target: VUS },
        { duration: __ENV.RAMP_DOWN || '10s', target: 0 },
      ],
      thresholds,
    };

function verify(res, name, text) {
  check(res, {
    [`${name}: статус 200`]: (r) => r.status === 200,
    [`${name}: є ${text}`]: (r) => String(r.body).includes(text),
  });
  sleep(Math.random() * 2 + 1);
  return res;
}

function open(path, name, text) {
  return verify(http.get(`${BASE}${path}`, { tags: { name } }), name, text);
}

function submit(page, action, fields, name, text) {
  const res = page.submitForm({
    formSelector: `form[action="${action}"]`,
    fields,
    params: { tags: { name } },
  });
  return verify(res, name, text);
}

export default function () {
  if (!USERNAME || !PASSWORD) fail('Set PETSTORE_USER and PETSTORE_PASSWORD');

  group('Логін', () => {
    const form = open('/account', 'Форма входу', '/account/signon');
    submit(form, '/account/signon', { username: USERNAME, password: PASSWORD },
      'Логін', '/account/signoff');
  });

  group('Перегляд товару', () => {
    open('/catalog/viewCategory?categoryId=FISH', 'Категорія', 'FI-SW-01');
    open('/catalog/viewProduct?productId=FI-SW-01', 'Товар', 'EST-1');
    open('/catalog/viewItem?itemId=EST-1', 'Позиція', 'workingItemId=EST-1');
  });
}
