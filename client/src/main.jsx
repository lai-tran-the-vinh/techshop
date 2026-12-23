import router from './routes';
import { StrictMode } from 'react';
import { App as AntdApp, ConfigProvider } from 'antd';
import { HiOutlineXMark, HiOutlineChevronRight } from 'react-icons/hi2';
import 'antd/dist/reset.css'; // cần cho Ant Design v5
import { AppProvider } from '@contexts';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import 'slick-carousel/slick/slick.css';
import 'slick-carousel/slick/slick-theme.css';
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ConfigProvider
      modal={{ closeIcon: <HiOutlineXMark size={18} /> }}
      drawer={{ closeIcon: <HiOutlineXMark size={18} /> }}
      tag={{ closeIcon: <HiOutlineXMark size={13} /> }}
      alert={{ closeIcon: <HiOutlineXMark size={16} /> }}
      image={{ preview: { closeIcon: <HiOutlineXMark size={20} /> } }}
      collapse={{
        expandIcon: ({ isActive }) => (
          <HiOutlineChevronRight
            size={14}
            style={{
              transform: isActive ? 'rotate(90deg)' : 'rotate(0deg)',
              transition: 'transform 0.2s ease',
            }}
          />
        ),
      }}
      theme={{
        token: {
          fontFamily: 'Inter, sans-serif',
          colorPrimary: '#dc2626',
          controlHeight: 40,
        },
        components: {
          Input: {
            activeBorderColor: '#dc2626',
            hoverBorderColor: '#dc2626',
            activeShadow: '0',
          },
          Select: {
            activeBorderColor: '#dc2626',
            hoverBorderColor: '#dc2626',
            activeShadow: '0',
          },
          Card: {
            padding: 0,
          },
        },
        message: {
          top: 80,
          duration: 2,
          maxCount: 3,
        },
      }}
    >
      <AntdApp>
        <QueryClientProvider client={queryClient}>
          <AppProvider>
            <RouterProvider router={router} />
          </AppProvider>
        </QueryClientProvider>
      </AntdApp>
    </ConfigProvider>
  </StrictMode>,
);
