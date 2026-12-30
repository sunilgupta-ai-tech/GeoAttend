module.exports = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 3000),
  jwtSecret: process.env.JWT_SECRET || 'geoattend-dev-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  devOtp: process.env.DEV_OTP || '123456',
  isProduction: process.env.NODE_ENV === 'production',
};
