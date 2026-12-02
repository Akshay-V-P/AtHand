import { CreateAiDto } from "../../application/dtos/CreateAiDto";
import { UpdateAiDto } from "../../application/dtos/UpdateAiDto";
import { Ai } from "../entities/Ai";

export interface AiRepository {
  create(input: CreateAiDto): Promise<Ai>;
  findById(id: string): Promise<Ai | null>;
  findAll(): Promise<Ai[]>;
  update(id: string, input: UpdateAiDto): Promise<Ai | null>;
  delete(id: string): Promise<boolean>;
}

