export default {
  content: ['./index.html', './src/**/*.{vue,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Màu nhấn của toàn giao diện: đổi tông chỉ sửa tại đây (và --kallo-primary* trong style.css)
        accent: { DEFAULT: '#16a34a', hover: '#15803d', ink: '#15803d', soft: '#f0fdf4', line: '#bbf7d0' },
      },
    },
  },
  plugins: [],
};
