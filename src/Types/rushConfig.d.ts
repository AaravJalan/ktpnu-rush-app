declare type RushConfig = {
  cycleName: string;
  applicationDeadline: string;
  vpTechContact: string;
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
