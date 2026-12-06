import { ComingSoon } from '@/components/ComingSoon';

// My Chats: saved conversations need login, which comes after the demo slice.
export default function ChatsScreen() {
  return (
    <ComingSoon
      icon="chatbubble-outline"
      title="My Chats"
      description="Saving your questions and answers will come later. For now, each answer is shown once and not stored."
    />
  );
}
