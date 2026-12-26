import React, { useState, useRef, useEffect } from 'react';
import SpeechToTextButton from './SpeechToTextButton';
import {
  IoClose,
  IoRefresh,
  IoExpand,
  IoContract,
  IoChevronForward,
  IoChatbubbleEllipses,
} from 'react-icons/io5';
import { HiPaperAirplane } from 'react-icons/hi2';
import { RiCustomerService2Fill } from 'react-icons/ri';
import axiosInstance, { callFreshToken } from '@/services/apis';
import { jwtDecode } from 'jwt-decode';
import { useAppContext } from '@/contexts';
import { useLocation } from 'react-router-dom';

const QUICK_REPLIES = [
  'Cho tôi điện thoại giá rẻ',
  'Máy bị lỗi màn hình xanh',
  'Chính sách bảo hành',
  'Shop bán những hãng nào?',
];

const INITIAL_MESSAGE = {
  sender: 'bot',
  text: 'Chào bạn! TechShop có thể hỗ trợ gì cho bạn hôm nay? Chọn nhanh câu hỏi bên dưới hoặc nhắn trực tiếp nhé.',
  quickReplies: QUICK_REPLIES,
};

const Chatbot = () => {
  const { user } = useAppContext();
  const location = useLocation();
  const chatBoxRef = useRef(null);
  const inputRef = useRef(null);
  const wasRecordingRef = useRef(false);

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [visible, setVisible] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [chatHistory, setChatHistory] = useState([]);
  const [isStickyBarVisible, setIsStickyBarVisible] = useState(
    () =>
      typeof document !== 'undefined' &&
      document.documentElement.dataset.pdStickyBar === 'visible',
  );

  // Đồng bộ theo thanh mua hàng cố định ở trang chi tiết sản phẩm
  useEffect(() => {
    const handleStickyBarChange = (event) => {
      setIsStickyBarVisible(Boolean(event.detail?.visible));
    };
    window.addEventListener('techshop:sticky-bar-change', handleStickyBarChange);
    return () => {
      window.removeEventListener(
        'techshop:sticky-bar-change',
        handleStickyBarChange,
      );
    };
  }, []);

  // --- Lưu và load lịch sử chat ---
  useEffect(() => {
    try {
      const savedChat = localStorage.getItem('chat_history');
      if (savedChat) {
        setChatHistory(JSON.parse(savedChat));
      } else {
        const initialChat = [INITIAL_MESSAGE];
        setChatHistory(initialChat);
        localStorage.setItem('chat_history', JSON.stringify(initialChat));
      }
    } catch (error) {
      console.error('Error loading chat history:', error);
      setChatHistory([INITIAL_MESSAGE]);
    }
  }, []);

  useEffect(() => {
    if (chatHistory.length > 0) {
      localStorage.setItem('chat_history', JSON.stringify(chatHistory));
    }
  }, [chatHistory]);

  useEffect(() => {
    if (chatBoxRef.current) {
      chatBoxRef.current.scrollTo({
        top: chatBoxRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [chatHistory, visible]);

  useEffect(() => {
    if (wasRecordingRef.current && !isRecording) {
      inputRef.current?.focus();
    }
    wasRecordingRef.current = isRecording;
  }, [isRecording]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 92)}px`;
  }, [input, visible]);

  // --- Kiểm tra và refresh token nếu cần ---
  const ensureValidToken = async () => {
    const token = localStorage.getItem('access_token');
    if (!token) return null;

    try {
      const decoded = jwtDecode(token);
      const currentTime = Date.now() / 1000;

      if (decoded.exp - currentTime > 120) {
        return token;
      }

      const res = await callFreshToken();
      const newToken = res.data?.data?.access_token;

      if (newToken) {
        localStorage.setItem('access_token', newToken);
        axiosInstance.defaults.headers.common.Authorization = `Bearer ${newToken}`;
        return newToken;
      }

      return null;
    } catch (error) {
      console.error('Chatbot: Lỗi kiểm tra token:', error);
      return null;
    }
  };

  // --- Gửi tin nhắn hoặc payload đến Rasa ---
  const handleSend = async (textToSend = null, isPayload = false) => {
    const messageText = textToSend || input;
    if (!messageText.trim()) return;

    if (!isPayload) {
      setChatHistory((prev) => [
        ...prev,
        { sender: 'user', text: messageText },
        { sender: 'bot', loading: true },
      ]);
    } else {
      setChatHistory((prev) => [...prev, { sender: 'bot', loading: true }]);
    }

    setInput('');
    setLoading(true);

    try {
      const validToken = await ensureValidToken();

      if (user && !validToken) {
        setChatHistory((prev) => [
          ...prev.slice(0, -1),
          {
            sender: 'bot',
            text: 'Phiên đăng nhập đã hết hạn. Vui lòng <a href="/login">đăng nhập lại</a> để tiếp tục.',
          },
        ]);
        setLoading(false);
        return;
      }

      const payload = {
        sender: user?._id || 'guest_user',
        message: messageText,
        metadata: {
          accessToken: validToken,
        },
      };

      const response = await axiosInstance.post(
        import.meta.env.VITE_RASA_URL,
        payload,
      );

      if (response.status === 200 && Array.isArray(response.data)) {
        const rasaResponses = response.data;
        const newMessages = rasaResponses.map((res) => ({
          sender: 'bot',
          text:
            res.text ||
            res.custom ||
            'Xin lỗi, tôi chưa hiểu rõ yêu cầu của bạn.',
          buttons: res.buttons || [],
        }));

        setChatHistory((prev) => [...prev.slice(0, -1), ...newMessages]);
      }
    } catch (error) {
      console.error('Lỗi khi gửi tin:', error);
      setChatHistory((prev) => [
        ...prev.slice(0, -1),
        {
          sender: 'bot',
          text: 'Xin lỗi, hiện không thể kết nối với máy chủ. Vui lòng thử lại sau.',
        },
      ]);
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const handleQuickReply = (text) => {
    handleSend(text);
  };

  const handleButtonPress = (title, payload) => {
    setChatHistory((prev) => [...prev, { sender: 'user', text: title }]);
    handleSend(payload, true);
  };

  const handleTranscript = (text) => {
    setInput(text);
    handleSend(text);
  };

  const handleListeningChange = (isListening) => {
    setIsRecording(isListening);
  };

  const handleClearChat = async () => {
    try {
      localStorage.removeItem('chat_history');
      const initialChat = [INITIAL_MESSAGE];
      setChatHistory(initialChat);
      localStorage.setItem('chat_history', JSON.stringify(initialChat));

      await axiosInstance.post(import.meta.env.VITE_RASA_URL, {
        message: '/restart_slot',
        sender: user?._id || 'guest_user',
      });
    } catch (error) {
      console.error('Error clearing chat:', error);
    }
  };

  const toggleChat = () => {
    setVisible((prev) => !prev);
    setIsFullScreen(false);
  };

  const toggleFullScreen = () => setIsFullScreen((prev) => !prev);

  const canSend = !loading && Boolean(input.trim()) && !isRecording;

  // Tự động né thanh hành động cố định ở đáy trang ProductDetail (chỉ khi thanh hiện) & Cart (mobile)
  const isProductDetail = /^\/product\/(?!all\/)/.test(location.pathname);
  const hasProductStickyBar = isProductDetail && isStickyBarVisible;
  const isCartPage = location.pathname === '/cart';

  const launcherBottomClass = hasProductStickyBar
    ? 'bottom-[80px] sm:bottom-[84px]'
    : isCartPage
      ? 'bottom-[88px] lg:bottom-[24px]'
      : 'bottom-[24px]';

  const panelPositionClass = isFullScreen
    ? `top-[84px] right-[16px] sm:right-[24px] ${
        hasProductStickyBar
          ? 'bottom-[80px] sm:bottom-[84px]'
          : isCartPage
            ? 'bottom-[84px] lg:bottom-[20px]'
            : 'bottom-[20px]'
      } left-[16px] md:left-auto md:w-[min(680px,calc(100vw-48px))] rounded-[14px]`
    : `${
        hasProductStickyBar
          ? 'bottom-[80px] sm:bottom-[84px] h-[min(520px,calc(100vh-170px))]'
          : isCartPage
            ? 'bottom-[84px] lg:bottom-[20px] h-[min(520px,calc(100vh-170px))] lg:h-[min(560px,calc(100vh-110px))]'
            : 'bottom-[20px] h-[min(560px,calc(100vh-110px))]'
      } right-[16px] sm:right-[24px] w-[calc(100vw-32px)] sm:w-[385px] rounded-[14px]`;

  return (
    <>
      {visible && (
        <div
          className={`fixed z-[1000] bg-white flex flex-col overflow-hidden border border-[#d1d5db] chatbot-panel-enter font-inter print:hidden transition-[bottom] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${panelPositionClass}`}
        >
          {/* Header CSKH màu đỏ thương hiệu TechShop */}
          <div className="bg-[#cb1c22] px-[14px] py-[9px] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-[9px]">
              <div className="w-[32px] h-[32px] rounded-full bg-white text-[#cb1c22] flex items-center justify-center shrink-0">
                <RiCustomerService2Fill size={18} />
              </div>
              <div className="leading-tight">
                <div className="text-[14px] font-bold text-white">
                  Hỗ trợ TechShop
                </div>
                <div className="text-[11px] text-white/85 mt-[1px]">
                  Tư vấn sản phẩm & bảo hành
                </div>
              </div>
            </div>

            <div className="flex items-center gap-[2px]">
              <button
                type="button"
                onClick={toggleFullScreen}
                className="chatbot-header-btn"
                title={isFullScreen ? 'Thu nhỏ' : 'Mở rộng'}
              >
                {isFullScreen ? (
                  <IoContract size={17} />
                ) : (
                  <IoExpand size={17} />
                )}
              </button>
              <button
                type="button"
                onClick={handleClearChat}
                className="chatbot-header-btn"
                title="Bắt đầu cuộc trò chuyện mới"
              >
                <IoRefresh size={17} />
              </button>
              <button
                type="button"
                onClick={toggleChat}
                className="chatbot-header-btn"
                title="Đóng"
              >
                <IoClose size={20} />
              </button>
            </div>
          </div>

          {/* Nội dung chat nền xám nhẹ đồng bộ trang chủ */}
          <div
            ref={chatBoxRef}
            className="flex-1 overflow-y-auto px-[14px] py-[14px] bg-[#f5f5f5] chatbot-scroll flex flex-col gap-[12px]"
          >
            {chatHistory.map((msg, index) => (
              <div key={index} className="flex flex-col gap-[8px]">
                {msg.sender === 'bot' ? (
                  <div className="flex justify-start">
                    {msg.quickReplies && msg.quickReplies.length > 0 ? (
                      /* Thẻ lời chào + danh sách hỏi đáp gắn liền (kiểu FPTShop / Shopee CSKH) */
                      <div className="w-[90%] bg-white rounded-[12px] rounded-tl-[2px] border border-[#e5e7eb] overflow-hidden">
                        <div
                          className="px-[14px] py-[11px] text-[13.5px] leading-[1.55] text-[#1f2937] chatbot-prose"
                          dangerouslySetInnerHTML={{ __html: msg.text }}
                        />
                        <div className="border-t border-[#f0f0f0] divide-y divide-[#f3f4f6]">
                          {msg.quickReplies.map((reply, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => handleQuickReply(reply)}
                              disabled={loading}
                              className="chatbot-faq-row"
                            >
                              <span>{reply}</span>
                              <IoChevronForward
                                size={16}
                                className="shrink-0 opacity-75"
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="max-w-[85%] bg-white text-[#1f2937] px-[13px] py-[9px] rounded-[12px] rounded-tl-[2px] border border-[#e5e7eb]">
                        {msg.loading ? (
                          <div className="flex items-center gap-[5px] py-[4px] px-[2px]">
                            <span className="typing-dot w-[6px] h-[6px] rounded-full bg-[#cb1c22] inline-block" />
                            <span className="typing-dot w-[6px] h-[6px] rounded-full bg-[#cb1c22] inline-block" />
                            <span className="typing-dot w-[6px] h-[6px] rounded-full bg-[#cb1c22] inline-block" />
                          </div>
                        ) : (
                          <div
                            className="text-[13.5px] leading-[1.55] text-[#1f2937] chatbot-prose break-words"
                            dangerouslySetInnerHTML={{ __html: msg.text }}
                          />
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex justify-end">
                    <div className="max-w-[80%] bg-[#cb1c22] text-white px-[13px] py-[8px] rounded-[12px] rounded-tr-[2px]">
                      <p className="m-0! text-[13.5px] leading-[1.45] whitespace-pre-wrap break-words">
                        {msg.text}
                      </p>
                    </div>
                  </div>
                )}

                {/* Nút chọn từ Rasa */}
                {msg.sender === 'bot' && msg.buttons?.length > 0 && (
                  <div className="flex flex-wrap gap-[6px]">
                    {msg.buttons.map((button, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          handleButtonPress(button.title, button.payload)
                        }
                        disabled={loading}
                        className="chatbot-action-btn"
                      >
                        {button.title}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Khu vực nhập tin nhắn dạng viên nang phẳng, gọn và chuyên nghiệp */}
          <div className="chatbot-composer-wrap">
            <div
              className={`chatbot-composer ${
                isRecording ? 'is-recording' : ''
              }`}
            >
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (canSend) handleSend();
                  }
                }}
                placeholder={
                  isRecording
                    ? 'Đang nghe giọng nói của bạn...'
                    : 'Nhập tin nhắn...'
                }
                disabled={loading || isRecording}
                className="chatbot-composer-input"
              />

              <div className="chatbot-composer-actions">
                <SpeechToTextButton
                  onTranscript={handleTranscript}
                  onListeningChange={handleListeningChange}
                />
                <button
                  type="button"
                  onClick={() => handleSend()}
                  disabled={!canSend}
                  aria-label="Gửi tin nhắn"
                  title="Gửi tin nhắn"
                  className={`chatbot-send-btn ${
                    canSend ? 'is-active' : 'is-disabled'
                  }`}
                >
                  <HiPaperAirplane size={15} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Nút nổi CSKH màu đỏ thương hiệu TechShop */}
      {!visible && (
        <div
          className={`fixed ${launcherBottomClass} right-[16px] sm:right-[24px] z-[999] print:hidden transition-[bottom] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)]`}
        >
          <button
            type="button"
            onClick={toggleChat}
            aria-label="Chat tư vấn TechShop"
            className="chatbot-launcher"
          >
            <IoChatbubbleEllipses size={20} />
            <span className="hidden sm:inline whitespace-nowrap">
              Chat tư vấn
            </span>
          </button>
        </div>
      )}
    </>
  );
};

export default Chatbot;
