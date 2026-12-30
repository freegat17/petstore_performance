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
        { duration: __ENV.HOLD || '1m', target: VUS },
        { duration: __ENV.RAMP_DOWN || '10s', target: 0 },
      ],
      thresholds,
    };

function verify(res, name, text) {
  check(res, {
    [`${name}: статус 200`]: (r) => r.status === 200,
    [`${name}: есть ${text}`]: (r) => String(r.body).includes(text),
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

  group('Логин', () => {
    const form = open('/account', 'Форма входа', '/account/signon');
    submit(form, '/account/signon', { username: USERNAME, password: PASSWORD },
      'Логин', '/account/signoff');
  });

  group('Корзина', () => {
    open('/catalog/viewCategory?categoryId=CATS', 'Категория', 'FL-DLH-02');
    open('/catalog/viewProduct?productId=FL-DLH-02', 'Товар', 'EST-17');
    const cart = open('/cart/addItem?workingItemId=EST-17', 'В корзину', 'name="EST-17"');
    submit(cart, '/cart/update', { 'EST-17': '3' }, 'Количество 3', '$280.50');
  });

  group('Оплата', () => {
    const payment = open('/order/new', 'Страница оплаты', 'Payment Details');
    const confirm = submit(payment, '/order/new', {}, 'Данные оплаты', 'name="confirmed"');
    submit(confirm, '/order/new', {}, 'Подтверждение', 'your order has been submitted');
    open('/catalog', 'Главная', 'Welcome');
  });
}
