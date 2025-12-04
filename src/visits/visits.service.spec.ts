import { Test, TestingModule } from "@nestjs/testing";
import { getModelToken } from "@nestjs/mongoose";
import { VisitsService } from "./visits.service";
import { Visit } from "./entities/visit.entity";

describe("VisitsService", () => {
  let service: VisitsService;

  beforeEach(async () => {
    const mockModel = {
      create: jest.fn(),
      find: jest.fn(),
      findOne: jest.fn(),
      findById: jest.fn(),
      findByIdAndUpdate: jest.fn(),
      findByIdAndDelete: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VisitsService,
        {
          provide: getModelToken(Visit.name),
          useValue: mockModel,
        },
      ],
    }).compile();

    service = module.get<VisitsService>(VisitsService);
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });
});
