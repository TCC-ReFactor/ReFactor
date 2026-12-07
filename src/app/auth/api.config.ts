import { InjectionToken } from "@angular/core";

export interface ApiConfig {
  baseUrl: string;
  endpoints: {
    login: string;
    profileById: string;
    adsByResponsibleId: string;
    organizationImage: string;
    adsFeedByPage: string;
    announcementsCarousel: string;
    createAnnouncement: string;
    editAnnouncement: string;
    deleteAnnouncement: string;
    announcementEditViewById: string;
    adById: string;
    createOrganization: string;
    createAccount: string;
  };
}

export const API_CONFIG = new InjectionToken<ApiConfig>("API_CONFIG", {
  providedIn: "root",
  factory: () => ({
    baseUrl: "https://refact-api-gteq.onrender.com/api", //"http://127.0.0.1:3307/api",
    endpoints: {
      login: "/logInto",
      profileById: "/profile",
      adsByResponsibleId: "/announcementsPage",
      organizationImage: "/organizationImage",
      adsFeedByPage: "/announcementsFeed",
      announcementsCarousel: "/announcementsCarousel",
      createAnnouncement: "/createAnnouncement",
      editAnnouncement: "/editAnnouncement",
      deleteAnnouncement: "/deleteAnnouncement",
      announcementEditViewById: "/announcementEditView",
      adById: "/anuncios",
      createOrganization: "/createOrg",
      createAccount: "/createAccount",
    },
  }),
});

export function apiUrl(config: ApiConfig, endpoint: string): string {
  return `${config.baseUrl.replace(/\/$/, "")}${endpoint}`;
}
