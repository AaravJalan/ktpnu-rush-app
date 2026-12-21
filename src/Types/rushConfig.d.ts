declare type RushConfig = {
  applicationsOpen?: boolean;
  cycleName: string;
  applicationDeadline: string;
  techEmail?: string;
  contactEmail?: string;
  dates: {
    networkingNight: string;
    coffeeChats: string;
    socialNight: string;
    groupInterviews: string;
    individualInterviews: string;
  };
  rooms?: {
    networkingNight?: string;
    socialNight?: string;
    groupInterviews?: string;
  };
};
