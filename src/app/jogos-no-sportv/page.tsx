import {
  buildChannelMetadata,
  ChannelSchedulePage,
} from "@/components/ChannelSchedulePage";

export async function generateMetadata() {
  return buildChannelMetadata("sportv");
}

export default function SportvPage() {
  return <ChannelSchedulePage channelId="sportv" />;
}
