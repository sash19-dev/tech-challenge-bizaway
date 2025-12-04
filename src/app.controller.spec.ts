import { Test, TestingModule } from "@nestjs/testing";
import { AppController } from "./app.controller";
import { VisitsService } from "./visits/visits.service";
import { Request } from "express";

describe("AppController", () => {
  let appController: AppController;
  let mockVisitsService: { create: jest.Mock };

  beforeEach(async () => {
    mockVisitsService = {
      create: jest.fn().mockResolvedValue({}),
    };

    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        {
          provide: VisitsService,
          useValue: mockVisitsService,
        },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe("visitorInfo", () => {
    it("should return visitor info", async () => {
      const mockRequest = {
        method: "GET",
        path: "/",
        query: {},
        ip: "127.0.0.1",
        socket: { remoteAddress: "127.0.0.1" },
        get: jest.fn().mockReturnValue("test-user-agent"),
      } as unknown as Request;

      const result = await appController.visitorInfo(mockRequest);

      expect(result).toHaveProperty("request");
      expect(result).toHaveProperty("user_agent");
      expect(mockVisitsService.create).toHaveBeenCalled();
    });
  });
});
