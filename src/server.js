const app = require('./app');
const config = require('./config');

app.listen(config.port, '0.0.0.0', () => {
  console.log(`GeoAttend running: http://localhost:${config.port}`);
  console.log('Demo logins (OTP 123456): Admin 9999999999 | Nodal 8888888888 | Employee 7777777777');
});
